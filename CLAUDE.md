# Find The Car Owner: project context

A car owner enters their details and their car in a mobile app and gets a QR code to
print. Anyone who scans it opens a web page, picks a predefined issue (lights on, flat
tire, being towed...), and the owner is alerted in the app.

Two rules shape the design:

- The person scanning needs no app and no account.
- They never see the owner's name, phone number, address or email.

`README.md` has the run, build and go-live steps. Keep it up to date when those change.

## Working with the owner of this project

- Explain things in plain language, with exact steps. Give commands for Windows
  PowerShell, one per block.
- Offer the options before large or hard-to-undo steps.
- They test on an Android phone with Expo Go, on the same Wi-Fi as the PC.

## Status (27 December 2026)

Update this section as things change.

| Item | State |
| --- | --- |
| Sign-up, sign-in, add car, scan page, report, alert in app | Works; checked in a browser |
| Save QR code to the phone's photos | Works; confirmed on the phone |
| App opens in Expo Go | Works; confirmed on the phone |
| Form fields staying above the keyboard | Written; not confirmed on the phone |
| Printing the QR sticker from a phone | Written; not tested on a phone |
| Phone notifications | Written; not tested. Needs a real build and Firebase |
| Code on GitHub | https://github.com/abdelrhmanUsama/FindCarOwner, branch `main` |
| Server on Fly.io | Deployed from the Fly.io website; https://find-car-owner.fly.dev answers. One machine and the `data` volume: not confirmed |
| Home page (`/`) and the app in the browser (`/app`) | Written; tested in Chrome on the PC; both load on the live site |
| Private admin page (`/admin`, view only) | Written and tested on the PC; not deployed yet. Needs the `ADMIN_PASSWORD` secret on Fly.io |
| "Get the Android app" button | Written; shows "coming soon" until `ANDROID_APP_URL` is set in `server/fly.toml` |
| Android build (EAS) | Never run. No Expo project ID in `app.json` yet |
| iPhone | Never tested |

### Next steps, in order

1. Deploy the admin page (see "Hosting") and set `ADMIN_PASSWORD`. Check that Fly.io has one machine and one volume named `data`.
2. Buy a domain, connect it to Fly.io, and set it as `PUBLIC_URL` in `server/fly.toml`.
   Do this **before any QR code is printed**.
3. Put the online address in `app/eas.json` (the `production` profile has none yet), and
   test a scan over mobile data.
4. Add `expo-updates`, so most app changes reach phones without a new build. Do this
   before the first real build.
5. Set up Firebase notifications and build the Android app (steps in `README.md`). Then set
   `ANDROID_APP_URL` in `server/fly.toml` to its download or Google Play link.

### Known gaps

- Owners can't edit their details. Accounts made before the address was added have none.
- No password reset (needs an email service) and no email verification.
- The owner said they had "some enhancements" in mind. Only the keyboard one was named.

## Layout

```text
app/                    Owner's mobile app: Expo SDK 58, React Native, TypeScript
  src/app/              Screens (Expo Router: every file here is a route)
    _layout.tsx         Providers, and which screens need sign-in
    sign-in.tsx  index.tsx  add-car.tsx  car/[id].tsx  account.tsx
  src/api.ts            Calls to the server, and which server address is used
  src/session.tsx       Signed-in state
  src/useServerData.ts  Loads data and refreshes it every 15 s while a screen is open
  src/ui.tsx            Shared components: Screen, Field, showError...
  src/exportQr.ts       Save the QR code to photos; print the sticker
  src/push.ts           Registers the phone for notifications
  plugins/withServerUrl.js  Build-time check of the server address
  eas.json              Build profiles: preview (APK, local server) and production
server/                 API, database and scan page: Node 22, Express 5, plain JavaScript (ESM)
  src/index.js          Starts the server; reads the environment variables
  src/app.js            All routes
  src/db.js             Database tables (created on start)
  src/issues.js         The predefined issues; the only place to edit them
  src/pages.js          HTML of the home, scan and admin pages
  src/admin.js          The private admin page: password check and what it reads
  src/auth.js  src/push.js
  web/                  The app built for browsers. Generated and committed; never edit by hand
  test/app.test.js      Tests
  data/app.db           Local database: real personal data, never commit it
  Dockerfile  fly.toml  Hosting on Fly.io
```

## Commands (from the project root)

```powershell
npm --prefix server run dev      # server on port 3000, restarts on changes
npm --prefix app start           # app; add  -- --clear  after changing packages
npm --prefix server test         # server tests
npm --prefix app run build:web   # rebuild server/web; run after every app change, then commit it
npm --prefix app run lint        # app lint
npx --prefix app tsc --noEmit -p app   # app type check
```

Before finishing: run the server tests for server changes, and lint plus the type check
for app changes.

## How it works

- **Server address in the app:** `EXPO_PUBLIC_API_URL` if set. Otherwise, in Expo Go, the
  PC running Expo, on port 3000.
- **QR code:** holds `PUBLIC_URL/c/<code>`, where the code is random. Without
  `PUBLIC_URL` (local use) it holds the PC's address, so it only works on that Wi-Fi.
- **App in the browser:** the server hosts `server/web` at `/app` (`baseUrl` in `app.json`). It
  always calls the address it was opened from, and has no phone notifications.
- **Admin page:** `/admin` asks for user name `admin` and `ADMIN_PASSWORD` (16 characters or
  more). Without it, the page does not exist. It is read-only; adding actions needs CSRF
  protection, because browsers send this sign-in automatically.
- **Scan page:** `GET /c/:code` shows the issues and `POST /c/:code` saves a report. It uses
  no JavaScript and has a strict Content-Security-Policy.
- **Repeats and limits:** the same issue for the same car within 5 minutes doesn't alert
  again. Each visitor address can send 10 reports per 10 minutes.
- **Sign-in:** random tokens, stored only as hashes. Passwords are hashed with scrypt.
- **Database:** Node's built-in `node:sqlite`, one file. Tables: `owners`, `sessions`,
  `cars`, `alerts`. Deleting an owner deletes everything linked to them.
- **Database changes:** tables use `CREATE TABLE IF NOT EXISTS`, so editing a column in
  `db.js` does **not** change an existing database. Once live, a changed column needs a
  migration. `owners.address` is the example: `openDb` adds it to older databases.

## Hosting

Fly.io was chosen because this small server should fit its Free plan ($5 of usage a month
with a card added). App `find-car-owner`, region `fra`, for users in Egypt.

First time only, after installing the tool and running `fly auth login`:

```powershell
fly apps create find-car-owner
```

Now, and after every server or scan-page change (pushing to GitHub does not deploy):

```powershell
fly deploy ./server --ha=false
```

- Keep to **one machine**. The database is a file on one disk, so a second machine would
  have separate data. That is what `--ha=false` is for.
- Do not add Fly Postgres or a dedicated IPv4 address: neither is needed.
- `TRUST_PROXY=2` is deliberate. Fly.io adds its own address after the visitor's, and with
  `1` all visitors would share one report limit.
- The disk keeps 14 days of automatic daily backups.

## Things that already went wrong

- **"Worklets mismatch" crash on start:** Expo was still running from before a package
  change. Stop it and start it with `--clear`.
- **"Not Found" in the app after adding a route:** the server was still running old code.
  Use `run dev`, which restarts by itself.
- **Screen stuck loading after sign-in:** `useFocusEffect` did not fire after the switch to
  signed-in screens. `useServerData.ts` uses `useIsFocused` with `useEffect`; keep it so.
- **Sharing the QR image failed on the phone** with `expo-sharing`. It was replaced by
  saving to photos.
- **Keyboard covering fields:** Android no longer shrinks the window for the keyboard. Forms
  use `KeyboardAwareScrollView` through `Screen` in `ui.tsx`; build new forms on `Screen`
  and `Field`.

## Rules

- For any work in `app/`, read `app/AGENTS.md` first. Expo changes often: look things up
  with `npx @expo/agent-cli docs:search`, and add packages with
  `npx @expo/agent-cli install`, both run from `app/`.
- Never put `ADMIN_PASSWORD` in `fly.toml` or any committed file. It is a Fly.io secret.
- Never commit `server/data/`, `.env` files, or the Firebase service account key.
- Never let the scan page or its responses reveal the owner's personal details.
- Tests must not touch `server/data/app.db`. Set `DB_PATH` to a temporary file.
