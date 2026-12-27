import assert from 'node:assert/strict';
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

const person = (email) => ({ name: 'Sara Private', phone: '555-0100', email, password: 'correct horse' });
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
  assert.doesNotMatch(page, /Sara|555-0100|a@example/, 'owner details stay private');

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
  const { body } = await api('POST', '/login', null, { email: 'e@example.com', password: 'correct horse' });
  assert.equal((await api('POST', '/logout', body.token)).status, 204);
  assert.equal((await api('GET', '/me', body.token)).status, 401);
});

test('deleting the account removes everything and disables the QR code', async () => {
  const { token, code } = await ownerWithCar('g@example.com');
  assert.equal((await api('DELETE', '/me', token)).status, 204);
  assert.equal((await fetch(`${base}/c/${code}`)).status, 404);
  assert.equal((await api('GET', '/me', token)).status, 401);
});

test('too many reports from one person are blocked', async () => {
  const { code } = await ownerWithCar('h@example.com');
  let status;
  for (let i = 0; i < 9; i++) status = (await report(code, 'alarm')).status;
  assert.equal(status, 429);
});
