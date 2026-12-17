# Configuration

## Mobile app

Create `purifier-mobile/.env`:

```text
EXPO_PUBLIC_API_BASE_URL=https://your-vercel-project.vercel.app
```

Restart Expo after changing `.env`. The mobile app uses `google-services.json` for Firebase and does not need Firebase web keys.

The API URL must point to the Vercel deployment without a trailing slash.

## Vercel API

Configure these environment variables in the Vercel project:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `EMAILJS_SERVICE_ID`
- `EMAILJS_TEMPLATE_ID`
- `EMAILJS_PUBLIC_KEY`
- `TEXTBEE_API_URL`
- `TEXTBEE_API_KEY`
- `TEXTBEE_DEVICE_ID`

## Admin panel

The existing Firebase web configuration is in `purifier-admin/src/firebase.js`.

The signed-in Firebase user must have this Firestore document:

```text
users/{uid}
{
  "role": "admin",
  "name": "Administrator"
}
```

Run locally with:

```text
cd purifier-admin
npm run dev
```
