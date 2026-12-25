# CashClone

A Cash App-style demo wallet packaged for Android with Capacitor.

CashClone is a local demo. It does not connect to a bank, move real money, or process real card payments. The wallet data is stored in the device's local storage.

## Features

- Home screen with balance, hide balance, and recent activity
- Send money to a contact or to a name, Cashtag, phone, or email
- Request money with pending requests that can be canceled
- Add Cash and Cash Out with a simulated linked bank
- Virtual CashClone Card with reveal details, copy number, freeze, and card controls
- Activity list with filters (All, Money in, Money out, Requests)
- Profile with account info, preferences, and reset demo wallet

## Run in a browser

The app is plain HTML, CSS, and JavaScript in `www/`. No build step is needed.

```bash
npm run serve
```

Then open <http://localhost:3000>.

## Build the Android APK

The workflow in `.github/workflows/build-apk.yml` builds a debug APK on every push. You can also run it manually.

1. Open the **Actions** tab.
2. Select **Build Android APK**.
3. Choose **Run workflow** to build manually, or push a commit to start a run.
4. Download the `cashclone-debug-apk` artifact when the run finishes.

To build locally, install Node.js, Java 17, and the Android SDK, then run:

```bash
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## Velvet creator app

This repository also contains **Velvet** in [`velvet/`](velvet/README.md): a creator storefront and studio with memberships, paid posts, tips, card and crypto checkout, a creator dashboard, and an AI writing studio.

Velvet runs on a zero-dependency Node server. Its demo checkout and demo AI writer work without keys. See the [Velvet README](velvet/README.md) for run steps, Stripe card + crypto setup, Baseten AI setup, and limitations.

```bash
cd velvet
npm start
```

### Velvet Android APK

The same workflow (`.github/workflows/build-apk.yml`) has a second job that builds `velvet-debug-apk`. The APK is a Capacitor shell in `velvet/mobile/` that opens the hosted Velvet URL. Set `server.url` in `velvet/mobile/capacitor.config.json` first, then run the workflow. Deploy the Velvet server with the Render Blueprint in `render.yaml`. See the [Velvet README](velvet/README.md#deploy-for-the-android-app-render) for steps.
