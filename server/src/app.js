import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import QRCode from 'qrcode';
import { adminRouter } from './admin.js';
import { checkPassword, hashPassword, hashToken, newCarCode, newToken } from './auth.js';
import { findIssue } from './issues.js';
import { homePage, messagePage, scanPage } from './pages.js';

// Repeat reports of the same issue inside this window do not alert the owner again.
const REPEAT_WINDOW_MS = 5 * 60 * 1000;

// The owner's app as a website. Made by "npm --prefix app run build:web".
const WEB_APP_DIR = fileURLToPath(new URL('../web', import.meta.url));

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function readText(body, field, label, max = 60) {
  const value = typeof body?.[field] === 'string' ? body[field].trim() : '';
  if (!value) throw new HttpError(400, `${label} is required.`);
  if (value.length > max) throw new HttpError(400, `${label} is too long (${max} characters at most).`);
  return value;
}

function readPassword(body) {
  const password = typeof body?.password === 'string' ? body.password : '';
  if (password.length < 8 || password.length > 200) {
    throw new HttpError(400, 'Use a password of at least 8 characters.');
  }
  return password;
}

/**
 * @param publicUrl address put inside QR codes, e.g. https://example.com.
 *   When empty (local development) the address of the request is used.
 */
export function createApp({ db, sendPush, publicUrl = '', trustProxy = 0, androidAppUrl = '', adminPassword = '', reportLimit = 10, authLimit = 20, adminLimit = 10 }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);

  const limiter = (limit, handler) =>
    rateLimit({ windowMs: 10 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false, handler });

  // The host calls this to check that the server and its database work.
  app.get('/health', (req, res) => {
    db.prepare('SELECT 1').get();
    res.send('ok');
  });

  // ---------- Web pages: the home page, and the pages for the person who scans the QR code ----------

  const pageHeaders = (req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    });
    next();
  };

  app.get('/', pageHeaders, (req, res) => res.send(homePage(androidAppUrl)));

  app.use('/c', pageHeaders);

  // ---------- Private admin page. Without a password it does not exist. ----------

  if (adminPassword) {
    const adminLimiter = rateLimit({
      windowMs: 10 * 60 * 1000,
      limit: adminLimit,
      skipSuccessfulRequests: true, // only wrong passwords count
      legacyHeaders: false,
      handler: (req, res) =>
        res.status(429).send(messagePage('Too many attempts', 'Please wait 10 minutes and try again.')),
    });
    app.use('/admin', pageHeaders, adminRouter({ db, password: adminPassword, limiter: adminLimiter }));
  }

  // ---------- The owner's app in the browser ----------

  app.use('/app', (req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
        "font-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });
    next();
  });
  // These file names change whenever their content does, so browsers may keep them.
  app.use('/app/_expo/static', express.static(`${WEB_APP_DIR}/_expo/static`, { immutable: true, maxAge: '1y', index: false }));
  app.use('/app', express.static(WEB_APP_DIR, { index: false, redirect: false }));
  // Every screen is the same file; the app reads the address and shows the right one.
  app.get('/app{/*screen}', (req, res, next) => {
    if (extname(req.path)) return res.status(404).send(messagePage('Page not found', 'Check the address and try again.'));
    res.set('Cache-Control', 'no-cache');
    res.sendFile('index.html', { root: WEB_APP_DIR }, (error) => error && next(error));
  });

  function loadScannedCar(req, res, next) {
    req.car = db.prepare('SELECT * FROM cars WHERE code = ?').get(req.params.code);
    if (req.car) return next();
    res.status(404).send(messagePage('This QR code is not active', 'The owner may have removed the car.'));
  }

  const reportLimiter = limiter(reportLimit, (req, res) =>
    res.status(429).send(messagePage('Too many reports', 'Please wait a few minutes and try again.')),
  );

  app.get('/c/:code', loadScannedCar, (req, res) => res.send(scanPage(req.car)));

  app.post(
    '/c/:code',
    reportLimiter,
    loadScannedCar,
    express.urlencoded({ extended: false, limit: '2kb' }),
    (req, res) => {
      const issue = findIssue(req.body?.issue);
      if (!issue) {
        return res.status(400).send(messagePage('Choose an issue', 'Go back and select what is wrong with the car.'));
      }
      const now = Date.now();
      const repeat = db
        .prepare('SELECT 1 FROM alerts WHERE car_id = ? AND issue = ? AND created_at > ?')
        .get(req.car.id, issue.id, now - REPEAT_WINDOW_MS);
      if (!repeat) {
        db.prepare('INSERT INTO alerts (car_id, issue, created_at) VALUES (?, ?, ?)').run(req.car.id, issue.id, now);
        // Not awaited: the alert is saved, so a slow push service must not hold up the page.
        pushToOwner(req.car, issue).catch((error) => console.error('Push failed:', error.message));
      }
      res.redirect(303, `/c/${req.car.code}/sent`);
    },
  );

  app.get('/c/:code/sent', loadScannedCar, (req, res) =>
    res.send(messagePage('Report sent', 'It is now in the owner’s app. Thank you for helping. You can close this page.')),
  );

  async function pushToOwner(car, issue) {
    const tokens = db
      .prepare('SELECT DISTINCT push_token FROM sessions WHERE owner_id = ? AND push_token IS NOT NULL')
      .all(car.owner_id)
      .map((row) => row.push_token);
    const dead = await sendPush(tokens, {
      title: `${issue.urgent ? 'Urgent: ' : ''}${car.make} ${car.model} (${car.plate})`,
      body: issue.label,
      data: { carId: car.id },
    });
    for (const token of dead) db.prepare('UPDATE sessions SET push_token = NULL WHERE push_token = ?').run(token);
  }

  // ---------- API for the owner's app ----------

  const api = express.Router();
  app.use('/api', api);

  // Any origin may call the API: it uses bearer tokens, not cookies.
  api.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
      'Cache-Control': 'no-store',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  api.use(express.json({ limit: '10kb' }));

  function startSession(ownerId) {
    const token = newToken();
    db.prepare('INSERT INTO sessions (token_hash, owner_id, created_at) VALUES (?, ?, ?)').run(
      hashToken(token), ownerId, Date.now(),
    );
    return { token };
  }

  const authLimiter = limiter(authLimit, (req, res) =>
    res.status(429).json({ error: 'Too many attempts. Wait a few minutes and try again.' }),
  );

  api.post('/register', authLimiter, async (req, res) => {
    const name = readText(req.body, 'name', 'Name');
    const phone = readText(req.body, 'phone', 'Phone number', 30);
    const address = readText(req.body, 'address', 'Address', 200);
    const email = readText(req.body, 'email', 'Email', 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
    const passwordHash = await hashPassword(readPassword(req.body));
    if (db.prepare('SELECT 1 FROM owners WHERE email = ?').get(email)) {
      throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
    }
    const { lastInsertRowid } = db
      .prepare('INSERT INTO owners (name, email, phone, address, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(name, email, phone, address, passwordHash, Date.now());
    res.status(201).json(startSession(lastInsertRowid));
  });

  api.post('/login', authLimiter, async (req, res) => {
    const email = readText(req.body, 'email', 'Email', 200).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password.slice(0, 200) : '';
    const owner = db.prepare('SELECT id, password_hash FROM owners WHERE email = ?').get(email);
    if (!owner || !(await checkPassword(password, owner.password_hash))) {
      throw new HttpError(401, 'The email or password is wrong.');
    }
    res.json(startSession(owner.id));
  });

  // Everything below needs a signed-in owner.
  api.use((req, res, next) => {
    const token = req.get('Authorization')?.replace(/^Bearer /, '') ?? '';
    const session = db.prepare('SELECT token_hash, owner_id FROM sessions WHERE token_hash = ?').get(hashToken(token));
    if (!session) throw new HttpError(401, 'Please sign in again.');
    req.session = session;
    next();
  });

  api.post('/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.session.token_hash);
    res.sendStatus(204);
  });

  api.put('/push-token', (req, res) => {
    const pushToken = readText(req.body, 'pushToken', 'Push token', 200);
    // A phone belongs to whoever signed in on it last.
    db.prepare('UPDATE sessions SET push_token = NULL WHERE push_token = ?').run(pushToken);
    db.prepare('UPDATE sessions SET push_token = ? WHERE token_hash = ?').run(pushToken, req.session.token_hash);
    res.sendStatus(204);
  });

  api.get('/me', (req, res) =>
    res.json(db.prepare('SELECT name, email, phone, address FROM owners WHERE id = ?').get(req.session.owner_id)),
  );

  // Change the owner's own details. Email stays fixed (changing it is sensitive and
  // would need a verification step we have not built yet).
  api.put('/me', (req, res) => {
    const name = readText(req.body, 'name', 'Name');
    const phone = readText(req.body, 'phone', 'Phone number', 30);
    const address = readText(req.body, 'address', 'Address', 200);
    db.prepare('UPDATE owners SET name = ?, phone = ?, address = ? WHERE id = ?').run(
      name, phone, address, req.session.owner_id,
    );
    res.sendStatus(204);
  });

  api.delete('/me', (req, res) => {
    db.prepare('DELETE FROM owners WHERE id = ?').run(req.session.owner_id);
    res.sendStatus(204);
  });

  const alertJson = ({ issue, ...alert }) => ({
    ...alert,
    label: findIssue(issue)?.label ?? issue,
    urgent: findIssue(issue)?.urgent ?? false,
  });

  function ownedCar(req) {
    const car = db
      .prepare('SELECT id, code, make, model, color, plate FROM cars WHERE id = ? AND owner_id = ?')
      .get(Number(req.params.id) || 0, req.session.owner_id);
    if (!car) throw new HttpError(404, 'This car was not found.');
    return car;
  }

  // Home screen: all cars, plus the alerts not seen yet.
  api.get('/home', (req, res) => {
    const cars = db
      .prepare('SELECT id, make, model, color, plate FROM cars WHERE owner_id = ? ORDER BY id')
      .all(req.session.owner_id);
    const alerts = db
      .prepare(
        `SELECT alerts.id, car_id AS carId, issue, alerts.created_at AS createdAt, seen_at AS seenAt
         FROM alerts JOIN cars ON cars.id = car_id
         WHERE owner_id = ? AND seen_at IS NULL ORDER BY alerts.id DESC LIMIT 100`,
      )
      .all(req.session.owner_id)
      .map(alertJson);
    res.json({ cars, alerts });
  });

  api.post('/cars', (req, res) => {
    const car = {
      make: readText(req.body, 'make', 'Make', 30),
      model: readText(req.body, 'model', 'Model', 30),
      color: readText(req.body, 'color', 'Color', 20),
      plate: readText(req.body, 'plate', 'Plate number', 15).toUpperCase(),
    };
    const { lastInsertRowid } = db
      .prepare('INSERT INTO cars (owner_id, code, make, model, color, plate, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(req.session.owner_id, newCarCode(), car.make, car.model, car.color, car.plate, Date.now());
    res.status(201).json({ id: Number(lastInsertRowid) });
  });

  // Level Q still scans when about a quarter of the sticker is dirty or damaged.
  const QR_OPTIONS = { errorCorrectionLevel: 'Q', margin: 4 };
  const scanUrlFor = (req, code) => `${publicUrl || `${req.protocol}://${req.get('host')}`}/c/${code}`;

  api.get('/cars/:id', async (req, res) => {
    const { code, ...car } = ownedCar(req);
    const scanUrl = scanUrlFor(req, code);
    const alerts = db
      .prepare(
        `SELECT id, car_id AS carId, issue, created_at AS createdAt, seen_at AS seenAt
         FROM alerts WHERE car_id = ? ORDER BY id DESC LIMIT 50`,
      )
      .all(car.id)
      .map(alertJson);
    const qrSvg = await QRCode.toString(scanUrl, { ...QR_OPTIONS, type: 'svg' });
    res.json({ ...car, scanUrl, qrSvg, alerts });
  });

  // The QR code as a base64 PNG, for saving to the phone's gallery.
  api.get('/cars/:id/qr', async (req, res) => {
    const png = await QRCode.toBuffer(scanUrlFor(req, ownedCar(req).code), { ...QR_OPTIONS, scale: 28 });
    res.json({ png: png.toString('base64') });
  });

  api.delete('/cars/:id', (req, res) => {
    db.prepare('DELETE FROM cars WHERE id = ?').run(ownedCar(req).id);
    res.sendStatus(204);
  });

  api.post('/alerts/:id/seen', (req, res) => {
    const { changes } = db
      .prepare(
        `UPDATE alerts SET seen_at = COALESCE(seen_at, ?)
         WHERE id = ? AND car_id IN (SELECT id FROM cars WHERE owner_id = ?)`,
      )
      .run(Date.now(), Number(req.params.id) || 0, req.session.owner_id);
    if (!changes) throw new HttpError(404, 'This alert was not found.');
    res.sendStatus(204);
  });

  api.use((req, res) => res.status(404).json({ error: 'Not found.' }));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status ?? 500;
    if (status >= 500) console.error(error);
    const message = status >= 500 ? 'Something went wrong on the server.' : error.message;
    if (req.path.startsWith('/api')) res.status(status).json({ error: message });
    else res.status(status).send(messagePage('Something went wrong', 'Please go back and try again.'));
  });

  return app;
}
