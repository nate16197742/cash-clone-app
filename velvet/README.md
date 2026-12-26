# Velvet

Velvet is a creator storefront and studio for the independent creator **Lena Vale** (`@lenavale`).

It brings memberships, paid posts, tips, card and crypto checkout, a creator dashboard, and an AI writing studio into one mobile-first app.

Velvet is a fictional, SFW creator business. No real person or adult content is involved. The demo works without any API keys or accounts.

## Features

- **Accounts:** email and password sign-in with two roles. The **creator** owns the Studio, composer, AI, and Wallet. **Fans** buy memberships, paid posts, and tips. Passwords are hashed with scrypt. Sessions use an HttpOnly cookie for 30 days.
- **Storefront:** creator profile, three membership tiers, free / members-only / paid posts, tips, and shareable storefront link.
- **Card payments:** demo card checkout by default; Stripe Checkout when live mode is on.
- **Crypto payments:** demo USDC, ETH, and BTC invoices with a QR code by default; Stripe Crypto (USDC) when live mode is on.
- **Creator Studio:** available balance, net earnings, recent supporters, 7-day chart, and content list with draft badges.
- **Composer:** write a post, pick a cover or gradient, choose public / members / paid access, set a price, save a draft, or publish.
- **Velvet AI:** five writing tools (Caption, Post idea, Fan reply, Pricing help, Bio), three drafts per request, copy, and "Use in post". Uses an offline demo writer by default and Baseten for live AI.
- **Wallet:** available balance, lifetime earnings, paid-out total, payment method status, manual payout ledger, and payout history.

All money amounts are in USD. Velvet keeps 15% of each sale and the creator keeps 85%.

## Run Velvet

Requires Node.js 20 or newer. There are no npm dependencies to install.

```bash
cd velvet
npm start
```

Open <http://localhost:3000>. For auto-restart while editing, run `npm run dev`.

Demo data is stored in `velvet/data/db.json`. It is created on first start and is ignored by git. Delete that file and restart the server to reset the demo.

### What is seeded

- Creator: Lena Vale, `@lenavale`, Los Angeles.
- Tiers: The Muse ($6), The Velvet ($14, most loved), Backstage ($32).
- Six posts: two free, two members-only, two paid ($8 and $12).
- Ten paid demo orders and one demo payout, so the dashboard is populated on first open.
- Two demo accounts (demo mode only):
  - Creator: `lena@velvet.app` / `velvet-demo`
  - Fan: `maya@example.com` / `velvet-fan` (owns the seeded The Velvet membership)
- Purchases, memberships, and unlocked posts are tied to the signed-in account.

## Accounts and sign-in

- Visitors can browse the storefront without an account. Buying, tipping, joining, and unlocking need a signed-in account.
- Sign in or create an account from the **Account** tab or the **Sign in** button on the storefront.
- **Creator role:** the creator sees the Studio, Create, AI, and Wallet tabs, and can pay out, publish, and use AI. Fans only see Storefront and Account and can read their own purchases.
- The server checks the role on every request. Locked post captions are removed on the server, and fans receive only their own orders. Financial stats and payout history are creator-only.
- In **demo mode**, the two demo accounts exist and can be used from the sign-in screen with one click.
- In **live mode**, there are no seeded accounts. The first account that chooses **Creator** during sign-up becomes the creator. After that, new sign-ups join as fans. Set `CREATOR_SETUP_CODE` to require a code for the creator sign-up.
- Sessions last 30 days and are stored in `data/db.json` as SHA-256 token hashes. Sign out from the Account screen, Studio header, or Wallet header.
- Login is limited to 10 failed attempts per IP and email in 10 minutes.

## How the demo works

- **Demo accounts are on by default.** Use the demo buttons on the sign-in screen, or enter the demo email and password listed above.
- **Demo checkout is on by default.** Card payments use a prefilled test card. Crypto payments show a simulated invoice with demo rates and an `I've sent it` button. No real money moves.
- **Memberships are one-time payments** for 30 days of access. They are not recurring subscriptions. Renewing the same tier extends the membership by 30 days from its current end date.
- **Paid posts are one-time unlocks** that stay on the device.
- **Tips are one-time payments**, from $0.01 up to $500.00.
- **Payouts are a manual ledger entry.** Recording a payout moves the available balance into payout history. It does not send money to a bank.
- **AI is in demo mode by default.** The server returns three template-based drafts and labels them "Demo writer".

## Go live

Copy `velvet/.env.example` to `velvet/.env` and fill in the values you need. Restart the server after changing `.env`.

### 1. Card and crypto payments with Stripe

Set:

```bash
PAYMENTS_MODE=live
STRIPE_SECRET_KEY=sk_live_...        # or sk_test_... for Stripe test mode
STRIPE_WEBHOOK_SECRET=whsec_...
PUBLIC_URL=https://your-domain.com   # used for Stripe success and cancel links
```

How it works:

- The server creates a Stripe Checkout Session for the order. Card orders request the `card` payment method. Crypto orders request the `crypto` payment method.
- Stripe Checkout handles the card or crypto payment. Velvet never sees card numbers or wallet keys.
- After payment, Stripe returns the fan to `/api/checkout/complete`. The server checks the session and marks the order paid.
- The webhook `/api/webhooks/stripe` also marks orders paid and verifies the `Stripe-Signature` header with `STRIPE_WEBHOOK_SECRET`.

Stripe Dashboard setup:

1. Complete Stripe account activation and enable **Checkout**.
2. Enable card payments (normally on by default).
3. For crypto: open **Settings → Payment methods**, request and enable **Crypto**. Stripe stablecoin payments (USDC) are only available to eligible businesses in supported countries and need account approval. If crypto is not enabled, crypto checkout shows the Stripe error and asks you to enable it.
4. Add a webhook endpoint for `https://your-domain.com/api/webhooks/stripe`, listen to `checkout.session.completed` and `checkout.session.async_payment_succeeded`, and put the signing secret in `STRIPE_WEBHOOK_SECRET`.

For local Stripe testing with the Stripe CLI:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
stripe trigger checkout.session.completed
```

Notes:

- Stripe API version: `STRIPE_API_VERSION` defaults to `2026-12-16.endive`. The Checkout Session request uses `allowed_payment_method_types[0]` (`card` or `crypto`), as required by current Stripe API versions. If your account needs a different API version, set `STRIPE_API_VERSION` and check Stripe's current Checkout documentation.
- `STRIPE_API_BASE` is an optional override for the Stripe API base URL. Leave it unset in production.
- Crypto is currently requested as USDC through Stripe Crypto. Stripe handles conversion, network support, and availability by country.
- Orders that fail to create a Stripe session are saved with status `failed`. They are not shown on the storefront and do not count toward earnings.

### 2. Live AI with Baseten

Set:

```bash
BASETEN_API_KEY=...
BASETEN_MODEL_ID=zai-org/GLM-5.3
BASETEN_API_URL=https://inference.baseten.co/v1/chat/completions
```

Velvet calls Baseten's OpenAI-compatible chat completions endpoint and asks for three suggestions as JSON. The UI labels live output "Live AI" and shows the model name. If the key is missing, the demo writer stays on; if a live request fails, the error appears in the AI panel.

To use a different OpenAI-compatible model, change `BASETEN_MODEL_ID`, or point `BASETEN_API_URL` at another compatible endpoint.

## Deploy for the Android app (Render)

Velvet needs a public HTTPS server for the Android app, because the app opens the hosted site. The repo includes a Render Blueprint in `render.yaml` at the repo root.

1. Push this repo to GitHub (public or private).
2. In the Render dashboard, choose **New + → Blueprint** and pick the repo. Render reads `render.yaml`.
3. Confirm the service. Render creates the `velvet` web service with root directory `velvet`, a 1 GB disk mounted at `/data`, and `DATA_DIR=/data`. Render prompts for `CREATOR_SETUP_CODE`, `PUBLIC_URL`, `PAYMENTS_MODE` (default `demo`), and the Stripe and Baseten keys. Leave the keys empty to keep demo checkout and the demo AI writer.
4. When the deploy is green, open `https://<service>.onrender.com/api/health`. It must return `{"ok":true,...}`.

## Build the Velvet Android APK

The Android app is a Capacitor shell in `velvet/mobile/`. It opens the hosted Velvet URL in a WebView, so the server must be deployed first.

1. Set the hosted URL in one place: `server.url` in `velvet/mobile/capacitor.config.json` (for example `https://velvet.onrender.com`).
2. Commit and push the change.
3. Open the **Actions** tab, select **Build Android APK**, and choose **Run workflow**. The `build-velvet` job fails with a clear message while the URL is still the placeholder.
4. Download the `velvet-debug-apk` artifact when the run finishes.

Notes:

- The APK is a debug build (`com.example.velvet`, app name `Velvet`). It is not signed for the Play Store.
- The shell does not bundle the Velvet server. Login, payments, and AI need the hosted URL to be reachable.
- Stripe Checkout opens inside the app. `server.allowNavigation` in `capacitor.config.json` lets `checkout.stripe.com` and `*.stripe.com` load in the WebView, so the login cookie is shared and Stripe's return URL lands back in the app. Other external links open in the phone browser.
- The login cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS. The Android WebView stores it, so sign-in lasts 30 days.
- The Android back button closes an open sheet, then goes to the storefront, then closes the app. On a Stripe page it goes back in WebView history.
- To build locally, install Node.js, Java 17, and the Android SDK, then run in `velvet/mobile/`:

```bash
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

The APK is written to `velvet/mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

Notes:

- **Disk and plan:** the Blueprint uses the paid `starter` plan because Render persistent disks need a paid web service. Disk storage costs $0.25 per GB per month. On the free plan, the disk is not allowed and `data/db.json` is wiped on every restart and deploy (accounts, orders, and posts would be lost).
- **Public URL:** Render sets `RENDER_EXTERNAL_URL`, and Velvet uses it when `PUBLIC_URL` is empty. Set `PUBLIC_URL=https://your-domain.com` after you add a custom domain.
- **Demo mode is open:** in demo mode, the demo creator account (`lena@velvet.app` / `velvet-demo`) exists and anyone can sign in with it. Use demo mode for a preview only. For a real launch, add a Stripe key, set `PAYMENTS_MODE=live`, set `CREATOR_SETUP_CODE`, and sign up the creator account first.
- **Live payments:** set `PUBLIC_URL` to the public URL, then add the webhook `https://<your-domain>/api/webhooks/stripe` in the Stripe dashboard and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
- **Not on Freebuff Sites:** Freebuff Sites runs Cloudflare Workers without a Node server or a persistent file system, so it cannot run `server.js` as is.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Server port. |
| `HOST` | `0.0.0.0` | Server bind address. |
| `DATA_DIR` | `velvet/data` | Folder for `db.json`. Set `/data` when a disk is mounted there. |
| `PUBLIC_URL` | request host | Public base URL used in Stripe return links. |
| `CREATOR_SETUP_CODE` | empty | Optional code required to create the creator account on a fresh live instance. |
| `PAYMENTS_MODE` | `demo` | Set to `live` with a Stripe key to enable real checkout. |
| `STRIPE_SECRET_KEY` | empty | Stripe secret key. Required for live payments. |
| `STRIPE_WEBHOOK_SECRET` | empty | Stripe webhook signing secret. Required to accept webhooks. |
| `STRIPE_API_VERSION` | `2026-12-16.endive` | Stripe API version header. |
| `STRIPE_API_BASE` | `https://api.stripe.com` | Optional Stripe API base URL override. |
| `BASETEN_API_KEY` | empty | Baseten API key. Enables live AI. |
| `BASETEN_MODEL_ID` | `zai-org/GLM-5.3` | Baseten model ID. |
| `BASETEN_API_URL` | `https://inference.baseten.co/v1/chat/completions` | OpenAI-compatible chat completions URL. |

## API routes

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Create a fan account, or the first creator account in live mode. Sets the session cookie. |
| `POST /api/auth/login` | Sign in with email and password. Sets the session cookie. |
| `POST /api/auth/logout` | End the session and clear the cookie. |
| `GET /api/state` | Data for the signed-in account: storefront, tiers, posts, own orders, and creator-only stats and payouts. Also mode flags. |
| `GET /api/health` | Server status, payments mode, and AI mode. |
| `POST /api/checkout` | Requires sign-in. Create a pending order. Returns demo order info or a Stripe redirect URL. |
| `POST /api/orders/:id/confirm-demo` | Requires sign-in and order owner. Mark a demo order paid. Disabled in live mode. |
| `GET /api/checkout/complete` | Stripe return URL. Checks the session and redirects to the receipt or pending state. |
| `POST /api/webhooks/stripe` | Stripe webhook endpoint with signature verification. |
| `POST /api/posts` | Creator only. Create a draft or published post. |
| `POST /api/payouts` | Creator only. Record a manual payout of the full available balance. |
| `POST /api/ai/generate` | Creator only. Generate three writing suggestions for a tool. |

## Project layout

```
velvet/
  server.js                 Zero-dependency Node HTTP server and JSON API
  package.json              start / dev scripts
  .env.example              Environment variable template
  public/
    index.html              App shell, tab bar, bottom sheet, icon sprite
    styles.css              Mobile-first Velvet theme
    app.js                  Storefront, Studio, Create, AI, Wallet, checkout UI
    manifest.webmanifest    PWA manifest
    icon.svg                App icon
    assets/                 Generated JPEG images for avatar, cover, and posts
  data/db.json              Created at runtime; not committed
  mobile/                   Capacitor Android shell
    capacitor.config.json   Hosted Velvet URL (server.url)
    package.json            Capacitor dependencies and android scripts
    www/index.html          Offline fallback page
render.yaml                 Render Blueprint at the repo root (Velvet web service + disk)
```

## Security and limitations

- Velvet has accounts and server-side role checks, but it is still a **single-creator app**. There is no password reset, email verification, two-factor sign-in, or account deletion.
- In live mode with no creator account yet, the first account that signs up as Creator owns the storefront. Set `CREATOR_SETUP_CODE` before you open a live instance to the public.
- Sessions are stored in `data/db.json` and last 30 days. The session cookie is `HttpOnly` and `SameSite=Lax`, and it gets `Secure` when `PUBLIC_URL` or the request uses HTTPS. Serve Velvet over HTTPS in production.
- There is no CSRF token. State-changing routes accept JSON only and the cookie is `SameSite=Lax`. Add CSRF tokens if you plan to embed Velvet in other sites.
- The server hides captions of locked posts and limits fan data to the fan's own orders. Media files in `public/assets` are still public static files. Put private media behind signed URLs or a private store before a production launch.
- `data/db.json` is a simple local JSON file for one server process. Use a real database for production traffic.
- Payouts are accounting entries only. Pay creators through your normal Stripe or bank payout flow.
- AI drafts can be wrong or off-brand. Review every draft before publishing or sending.
- CORS is not enabled. The frontend and API are served from the same origin.
- Content Security Policy is strict (`script-src 'self'`). External scripts, fonts, and analytics are not loaded by Velvet.
