import { timingSafeEqual } from 'node:crypto';
import express from 'express';
import { hashToken } from './auth.js';
import { adminPage, messagePage } from './pages.js';

const MAX_OWNERS = 100;
const MAX_ALERTS = 50;

/**
 * The private admin page. It only reads: nothing here changes the database.
 * The browser asks for a user name (always "admin") and the password.
 * @param limiter blocks an address after too many wrong passwords
 */
export function adminRouter({ db, password, limiter }) {
  const router = express.Router();
  const expected = Buffer.from(hashToken(`admin:${password}`));

  router.use(limiter, (req, res, next) => {
    const encoded = req.get('Authorization')?.match(/^Basic (.+)$/i)?.[1] ?? '';
    const given = Buffer.from(hashToken(Buffer.from(encoded, 'base64').toString()));
    // Comparing hashes in constant time gives no hint about how close a guess was.
    if (timingSafeEqual(given, expected)) return next();
    res.set('WWW-Authenticate', 'Basic realm="Admin", charset="UTF-8"');
    res.status(401).send(messagePage('Sign in needed', 'Reload the page and enter the admin user name and password.'));
  });

  router.get('/', (req, res) => {
    const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

    // Named columns only, so password hashes and sign-in tokens never reach the page.
    const owners = db
      .prepare(
        `SELECT id, name, email, phone, address, created_at AS createdAt FROM owners
         WHERE :q = '' OR instr(lower(name), lower(:q)) OR instr(email, lower(:q)) OR instr(phone, :q)
           OR instr(lower(address), lower(:q))
           OR EXISTS (SELECT 1 FROM cars WHERE owner_id = owners.id AND instr(lower(plate), lower(:q)))
         ORDER BY id DESC LIMIT ${MAX_OWNERS}`,
      )
      .all({ q: search });
    const carsOf = db.prepare(
      `SELECT make, model, color, plate, (SELECT COUNT(*) FROM alerts WHERE car_id = cars.id) AS alertCount
       FROM cars WHERE owner_id = ? ORDER BY id`,
    );
    const alerts = db
      .prepare(
        `SELECT issue, alerts.created_at AS createdAt, seen_at AS seenAt, make, model, plate
         FROM alerts JOIN cars ON cars.id = car_id ORDER BY alerts.id DESC LIMIT ${MAX_ALERTS}`,
      )
      .all();

    res.send(
      adminPage({
        search,
        totals: { owners: count('owners'), cars: count('cars'), alerts: count('alerts') },
        owners: owners.map((owner) => ({ ...owner, cars: carsOf.all(owner.id) })),
        alerts,
        maxOwners: MAX_OWNERS,
      }),
    );
  });

  return router;
}
