# Find The Car Owner

A car owner registers a car and gets a QR code to print. Anyone who scans it can
report a predefined issue, and the owner is alerted. The person scanning needs no
app and never sees the owner's name, phone number, address or email.

| Folder | What it is |
| --- | --- |
| `app/` | The owner's mobile app for Android and iPhone (Expo, React Native) |
| `server/` | The API, the database, and the web page that opens when the QR code is scanned |

## Try it on your phone

You need Node 22.13 or newer. The phone and the computer must be on the same Wi-Fi.

1. Start the server and leave it running:

   ```powershell
   npm --prefix server run dev
   ```

2. In a second terminal, start the app:

   ```powershell
   npm --prefix app start
   ```

3. Install **Expo Go** on the phone and scan the QR code shown in the terminal.
4. Create an account, add a car, then scan the car's QR code with another phone's camera.

If the phone cannot connect:

- Allow Node.js through Windows Firewall on private networks (ports 3000 and 8081).
- If Expo shows an address that is not your Wi-Fi address, set the right one before
  step 2. `ipconfig` lists it under your Wi-Fi adapter:

  ```powershell
  $env:REACT_NATIVE_PACKAGER_HOSTNAME = "192.168.1.3"
  ```

- If Expo Go says the project needs a different version, install the one for SDK 58
  from https://expo.dev/go.

**Do not print QR codes made this way.** They contain your computer's local address
and stop working outside your Wi-Fi.

## Change the list of issues

Edit `server/src/issues.js` and restart the server. The scan page and the app both use it.

## Update the app on the website

The server also hosts the app for browsers, at `/app`. After any change in `app/`, rebuild it:

```powershell
npm --prefix app run build:web
```

This refreshes `server/web`. Commit that folder with your change, then deploy the server.

## See the data (admin page)

`/admin` lists owners, cars and alerts. It is view-only, and stays off until you set a
password of at least 16 characters. Online, add it as a secret named `ADMIN_PASSWORD` in
the Fly.io dashboard. Never write it in `fly.toml`: that file is on GitHub.

On your computer, set it before starting the server:

```powershell
$env:ADMIN_PASSWORD = "choose-a-long-password"
```

Open the page and sign in with the user name `admin` and that password.

## Build the real app (Android)

This makes an installable app, so you no longer need Expo Go. Phone notifications
need this too. Run every command from the `app` folder.

1. Create a free account at https://expo.dev/signup.
2. Sign in and link the project. This adds a project ID to `app.json`:

   ```powershell
   npx eas-cli@latest login
   ```

   ```powershell
   npx eas-cli@latest init
   ```

3. Set up notifications in the [Firebase console](https://console.firebase.google.com):
   - Create a project, then add an Android app with the package name `com.findthecarowner.app`.
   - Download `google-services.json` into `app/`, and add this line inside `"android"` in `app.json`:
     `"googleServicesFile": "./google-services.json"`
   - Under **Settings > Service accounts**, click **Generate new private key**. This
     file is a secret: keep it outside the project folder.
   - On expo.dev, open the project's **Credentials** page, choose Android, and upload
     that key as the **FCM V1 service account key**.
4. Check the server address in `app/eas.json`, under `preview`. For testing it is this
   computer's Wi-Fi address (`ipconfig` shows it).
5. Build. Let it create a keystore when it asks:

   ```powershell
   npx eas-cli@latest build --platform android --profile preview
   ```

6. Open the link it prints on your phone and install the APK. Keep the server running
   while you test on the same Wi-Fi.

iPhone builds need a paid Apple Developer account ($99 a year). Publishing on Google
Play needs a one-time $25 registration.

## Go live

1. **Host the server** on Fly.io. The settings are in `server/fly.toml`, including the
   permanent disk for the database. Before printing any QR codes, set `PUBLIC_URL` there
   to your own domain: it goes inside every code, so changing it later breaks printed ones.

   First time only, after `fly auth login`:

   ```powershell
   fly apps create find-car-owner
   ```

   Now, and after every change to the server or scan page:

   ```powershell
   fly deploy ./server --ha=false
   ```

   `--ha=false` keeps it to one machine. The database is a file on one disk, so a second
   machine would have separate data.

   On another host, set `NODE_ENV=production`, `PUBLIC_URL`, `DB_PATH` (on a permanent
   disk) and `TRUST_PROXY` (how many addresses the host adds for its own proxies; if it is
   wrong, visitors share one report limit).

2. **Point the app at it**: in `app/eas.json`, add this inside `production`:
   `"env": { "EXPO_PUBLIC_API_URL": "https://example.com" }`
3. **Build for the store** with `--profile production` instead of `preview`.
4. **Turn on the home page's Android button**: set `ANDROID_APP_URL` in `server/fly.toml` to
   the app's download or Google Play link, then deploy the server.

Not built yet: password reset (needs an email service) and email verification.

## Checks

```powershell
npm --prefix server test
```
