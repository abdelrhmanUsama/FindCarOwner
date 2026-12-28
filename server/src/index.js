import { mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname } from 'node:path';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { sendPush } from './push.js';

const {
  PORT = '3000', DB_PATH = 'data/app.db', PUBLIC_URL = '', TRUST_PROXY = '0', ANDROID_APP_URL = '', ADMIN_PASSWORD = '', NODE_ENV,
} = process.env;

// QR codes get printed, so a live server must never guess its own address.
if (NODE_ENV === 'production' && !PUBLIC_URL.startsWith('https://')) {
  console.error('Set PUBLIC_URL to the https:// address of this server before running in production.');
  process.exit(1);
}

if (ANDROID_APP_URL && !ANDROID_APP_URL.startsWith('https://')) {
  console.error('ANDROID_APP_URL must start with https://.');
  process.exit(1);
}

// A weak password turns off only the admin page, not the whole site.
const adminReady = ADMIN_PASSWORD.length >= 16;
if (ADMIN_PASSWORD && !adminReady) console.error('The admin page is off: ADMIN_PASSWORD needs at least 16 characters.');

mkdirSync(dirname(DB_PATH), { recursive: true });
const app = createApp({
  db: openDb(DB_PATH),
  sendPush,
  publicUrl: PUBLIC_URL.replace(/\/+$/, ''),
  trustProxy: Number(TRUST_PROXY),
  androidAppUrl: ANDROID_APP_URL,
  adminPassword: adminReady ? ADMIN_PASSWORD : '',
});

app.listen(Number(PORT), (error) => {
  if (error) throw error;
  console.log(`Server running on port ${PORT}. Addresses on this computer:`);
  for (const address of Object.values(networkInterfaces()).flat()) {
    if (address.family === 'IPv4') console.log(`  http://${address.address}:${PORT}`);
  }
});
