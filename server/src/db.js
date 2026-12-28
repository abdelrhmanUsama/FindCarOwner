import { DatabaseSync } from 'node:sqlite';

export function openDb(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS owners (
      id            INTEGER PRIMARY KEY,
      name          TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE,
      phone         TEXT NOT NULL,
      address       TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      created_at    INTEGER NOT NULL
    );

    -- One row per signed-in device. Only a hash of the token is stored.
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      owner_id   INTEGER NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
      push_token TEXT,
      created_at INTEGER NOT NULL
    );

    -- "code" is the random value inside the QR code.
    CREATE TABLE IF NOT EXISTS cars (
      id         INTEGER PRIMARY KEY,
      owner_id   INTEGER NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
      code       TEXT NOT NULL UNIQUE,
      make       TEXT NOT NULL,
      model      TEXT NOT NULL,
      color      TEXT NOT NULL,
      plate      TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id         INTEGER PRIMARY KEY,
      car_id     INTEGER NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
      issue      TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      seen_at    INTEGER
    );

    CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(owner_id);
    CREATE INDEX IF NOT EXISTS cars_owner ON cars(owner_id);
    CREATE INDEX IF NOT EXISTS alerts_car ON alerts(car_id, created_at);
  `);

  // Databases made before the address was added. Existing owners keep an empty address.
  const ownerColumns = db.prepare('PRAGMA table_info(owners)').all().map((column) => column.name);
  if (!ownerColumns.includes('address')) {
    db.exec("ALTER TABLE owners ADD COLUMN address TEXT NOT NULL DEFAULT ''");
  }
  return db;
}
