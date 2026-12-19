# Configuration

This workspace has two separate projects. Keep local `.env` files, service
account keys, and private provider credentials out of Git.

## Mobile app

Create `purifier-mobile/.env` from `.env.example` and set:

```text
EXPO_PUBLIC_API_BASE_URL=https://your-vercel-project.vercel.app
```

Use the Vercel origin only, without a trailing slash. The app builds its API
requests as `/api/create-order` and `/api/verify-payment`. `EXPO_PUBLIC_*`
values are bundled into the client and must not contain secrets.

Android Firebase setup uses `purifier-mobile/google-services.json`, referenced
by `app.json`. Do not commit project-specific local environment files or
private keys.

## Admin dashboard Firebase

Create `purifier-admin/.env` from `.env.example` and configure the `VITE_FIREBASE_*`
values for the Firebase web app:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

The Firebase web configuration is client-side configuration, not an
authorization boundary. Protect data with Firestore Security Rules. An admin
must sign in with Firebase Authentication and have a `users/{uid}` Firestore
document with `role: "admin"`.

## Vercel API

Set these server-side environment variables in the Vercel project:

| Variable | Purpose |
| --- | --- |
| `FIREBASE_PROJECT_ID` | Firebase project used by Firebase Admin |
| `FIREBASE_CLIENT_EMAIL` | Service-account client email |
| `FIREBASE_PRIVATE_KEY` | Service-account private key; preserve newlines as `\n` if required by the provider |
| `ADMIN_WEB_ORIGIN` | Exact allowed admin dashboard origin(s); separate multiple origins with commas |
| `RAZORPAY_KEY_ID` | Server-side Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay order/payment verification secret |
| `EMAILJS_SERVICE_ID` | EmailJS service |
| `EMAILJS_PUBLIC_KEY` | EmailJS public key |
| `EMAILJS_PRIVATE_KEY` | EmailJS private/access token |
| `EMAILJS_OTP_TEMPLATE_ID` | EmailJS account verification template |
| `EMAILJS_ORDER_TEMPLATE_ID` | EmailJS order notification template |
| `TEXTBEE_API_KEY` | TextBee gateway API key |

Use Vercel's environment settings for production and preview deployments. Never
put Firebase Admin, Razorpay secret, EmailJS private, or TextBee credentials in
mobile `EXPO_PUBLIC_*` variables.

## Local product seeding

The product seeder uses a separate local service-account key at
`purifier-admin/scripts/serviceAccount.json`. The path is covered by the admin
project's `.gitignore`. Download the key directly to that path and do not commit
or print it. See [the admin README](./purifier-admin/README.md#product-catalog-seeder)
for the required catalog files and command.
