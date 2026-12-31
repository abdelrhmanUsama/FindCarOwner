import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { homePage } from '../src/pages.js';

let base, server;
const pushes = [];
const db = openDb(':memory:');

before(async () => {
  const app = createApp({
    db,
    sendPush: async (tokens, message) => (pushes.push({ tokens, ...message }), []),
    publicUrl: 'https://cars.test',
    reportLimit: 8,
    authLimit: 100,
    adminPassword: 'a long admin password',
    adminLimit: 3,
  });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function api(method, path, token, body) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text && response.status !== 204 ? JSON.parse(text) : null };
}
const report = (code, issue) =>
  fetch(`${base}/c/${code}`, { method: 'POST', body: new URLSearchParams({ issue }), redirect: 'manual' });

const person = (email) => ({ name: 'Sara Private', phone: '555-0100', address: '12 Hidden Street', email, password: 'correct horse' });
const car = { make: 'Kia', model: '<b>Rio</b>', color: 'Red', plate: 'abc 123' };

async function ownerWithCar(email) {
  const { body: { token } } = await api('POST', '/register', null, person(email));
  const { body: { id } } = await api('POST', '/cars', token, car);
  const { body: details } = await api('GET', `/cars/${id}`, token);
  return { token, id, code: details.scanUrl.split('/').pop(), details };
}

test('the home page opens', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
  const page = await response.text();
  assert.match(page, /href="\/app\/sign-in"/);
  assert.match(page, /href="\/app\/sign-in\?mode=existing"/);
  assert.match(page, /coming soon/);
  assert.match(homePage('https://example.com/app.apk'), /href="https:\/\/example\.com\/app\.apk"/);
});

test('the web app and its files are served', async () => {
  for (const path of ['/app', '/app/', '/app/sign-in?mode=existing', '/app/car/1']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    const script = (await response.text()).match(/src="(\/app\/_expo\/[^"]+\.js)"/)?.[1];
    assert.ok(script, `${path} loads the app`);
    assert.equal((await fetch(base + script)).status, 200);
  }
  assert.equal((await fetch(`${base}/app/missing.js`)).status, 404);
});

test('scan, report, and the owner is notified', async () => {
  const { token, id, code, details } = await ownerWithCar('a@example.com');
  assert.match(details.scanUrl, /^https:\/\/cars\.test\/c\//);
  assert.match(details.qrSvg, /<svg/);
  const { png } = (await api('GET', `/cars/${id}/qr`, token)).body;
  assert.equal(Buffer.from(png, 'base64').subarray(1, 4).toString(), 'PNG');
  await api('PUT', '/push-token', token, { pushToken: 'ExponentPushToken[a]' });

  const page = await (await fetch(`${base}/c/${code}`)).text();
  assert.match(page, /ABC 123/);
  assert.doesNotMatch(page, /<b>Rio/, 'car text is escaped');
  assert.doesNotMatch(page, /Sara|555-0100|Hidden Street|a@example/, 'owner details stay private');

  const sent = await report(code, 'lights_on');
  assert.equal(sent.status, 303);
  assert.equal((await fetch(new URL(sent.headers.get('location'), base))).status, 200);
  await report(code, 'lights_on');

  const home = (await api('GET', '/home', token)).body;
  assert.equal(home.alerts.length, 1, 'a quick repeat does not alert twice');
  assert.equal(home.alerts[0].label, 'The lights are on');
  assert.equal(pushes.length, 1);
  assert.deepEqual(pushes[0].tokens, ['ExponentPushToken[a]']);

  assert.equal((await api('POST', `/alerts/${home.alerts[0].id}/seen`, token)).status, 204);
  assert.equal((await api('GET', '/home', token)).body.alerts.length, 0);
  assert.equal((await api('GET', `/cars/${id}`, token)).body.alerts.length, 1, 'history is kept');
});

test('unknown issues and codes are refused', async () => {
  const { code } = await ownerWithCar('b@example.com');
  assert.equal((await report(code, 'made-up')).status, 400);
  assert.equal((await report('nope', 'lights_on')).status, 404);
});

test("owners cannot reach each other's cars or alerts", async () => {
  const mine = await ownerWithCar('c@example.com');
  const other = await ownerWithCar('d@example.com');
  await report(mine.code, 'towing');
  const alertId = (await api('GET', '/home', mine.token)).body.alerts[0].id;
  assert.equal((await api('GET', `/cars/${mine.id}`, other.token)).status, 404);
  assert.equal((await api('GET', `/cars/${mine.id}/qr`, other.token)).status, 404);
  assert.equal((await api('DELETE', `/cars/${mine.id}`, other.token)).status, 404);
  assert.equal((await api('POST', `/alerts/${alertId}/seen`, other.token)).status, 404);
  assert.equal((await api('GET', '/home', null)).status, 401);
});

test('sign in, sign out, and bad input', async () => {
  await api('POST', '/register', null, person('e@example.com'));
  assert.equal((await api('POST', '/register', null, person('E@example.com'))).status, 409);
  assert.equal((await api('POST', '/register', null, { ...person('f@example.com'), password: 'short' })).status, 400);
  assert.equal((await api('POST', '/login', null, { email: 'e@example.com', password: 'wrong' })).status, 401);
  assert.equal((await api('POST', '/register', null, { ...person('f@example.com'), address: ' ' })).status, 400);
  const { body } = await api('POST', '/login', null, { email: 'e@example.com', password: 'correct horse' });
  assert.equal((await api('GET', '/me', body.token)).body.address, '12 Hidden Street');
  assert.equal((await api('POST', '/logout', body.token)).status, 204);
  assert.equal((await api('GET', '/me', body.token)).status, 401);
});

test('owners can edit their own details, but not their email', async () => {
  const { token } = await ownerWithCar('edit@example.com');
  assert.equal(
    (await api('PUT', '/me', token, { name: 'New Name', phone: '0555-9', address: 'New Street 22' })).status,
    204,
  );
  const me = (await api('GET', '/me', token)).body;
  assert.equal(me.name, 'New Name');
  assert.equal(me.phone, '0555-9');
  assert.equal(me.address, 'New Street 22');
  assert.equal(me.email, 'edit@example.com', 'email is not changed');
  // Required fields are enforced.
  assert.equal((await api('PUT', '/me', token, { name: '', phone: '0555', address: 'x' })).status, 400);
  // Sign-in still works after the change.
  assert.equal((await api('POST', '/login', null, { email: 'edit@example.com', password: 'correct horse' })).status, 200);
});

test('a database from before addresses is upgraded without losing owners', () => {
  const folder = mkdtempSync(join(tmpdir(), 'fco-'));
  const path = join(folder, 'old.db');
  const old = new DatabaseSync(path);
  old.exec(`CREATE TABLE owners (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
    INSERT INTO owners VALUES (1, 'Old Owner', 'old@example.com', '1', 'x', 1);`);
  old.close();
  for (let i = 0; i < 2; i++) {
    const upgraded = openDb(path);
    assert.deepEqual({ ...upgraded.prepare('SELECT name, address FROM owners').get() }, { name: 'Old Owner', address: '' });
    upgraded.close();
  }
  rmSync(folder, { recursive: true });
});

test('deleting the account removes everything and disables the QR code', async () => {
  const { token, code } = await ownerWithCar('g@example.com');
  assert.equal((await api('DELETE', '/me', token)).status, 204);
  assert.equal((await fetch(`${base}/c/${code}`)).status, 404);
  assert.equal((await api('GET', '/me', token)).status, 401);
});

test('the admin page needs the password, and shows no secrets', async () => {
  const { token, code } = await ownerWithCar('admin-test@example.com');
  await report(code, 'leak');
  const admin = (password, query = '') =>
    fetch(`${base}/admin${query}`, {
      headers: password ? { Authorization: `Basic ${Buffer.from(`admin:${password}`).toString('base64')}` } : {},
    });

  const refused = await admin();
  assert.equal(refused.status, 401);
  assert.match(refused.headers.get('www-authenticate'), /^Basic/);
  assert.doesNotMatch(await refused.text(), /admin-test/);

  const response = await admin('a long admin password');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const page = await response.text();
  assert.match(page, /admin-test@example\.com/);
  assert.match(page, /Something is leaking/);
  assert.doesNotMatch(page, /<b>Rio/, 'car text is escaped');
  const { password_hash: hash } = db.prepare('SELECT password_hash FROM owners WHERE email = ?').get('admin-test@example.com');
  assert.ok(!page.includes(hash) && !page.includes(token) && !page.includes(code));

  assert.match(await (await admin('a long admin password', '?q=ADMIN-TEST')).text(), /admin-test@example\.com/);
  assert.match(await (await admin('a long admin password', '?q=nobody-here')).text(), /No owners to show/);

  for (let i = 0; i < 2; i++) assert.equal((await admin('wrong')).status, 401);
  assert.equal((await admin('wrong')).status, 429, 'guessing is blocked');
});

test('without an admin password there is no admin page', async () => {
  const other = createApp({ db, sendPush: async () => [] }).listen(0);
  await new Promise((resolve) => other.once('listening', resolve));
  assert.equal((await fetch(`http://127.0.0.1:${other.address().port}/admin`)).status, 404);
  other.close();
});

test('too many reports from one person are blocked', async () => {
  const { code } = await ownerWithCar('h@example.com');
  let status;
  for (let i = 0; i < 9; i++) status = (await report(code, 'alarm')).status;
  assert.equal(status, 429);
});
