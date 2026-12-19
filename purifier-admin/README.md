# PureFlow Admin

The admin project contains the React dashboard, Firebase-backed admin tools,
Vercel API functions, Firestore security rules, and the product catalog seeder.

## Requirements

- Node.js and npm
- Firebase project access
- Vercel CLI/account to run or deploy the API functions

## Local development

```powershell
cd purifier-admin
npm ci
Copy-Item .env.example .env
npm run dev
```

Set the `VITE_FIREBASE_*` values in `.env` for the Firebase web app. The Vite
development server serves the dashboard; the `api/` functions are Vercel
functions and are not served by Vite alone. Configure the server-side values in
Vercel, or use the Vercel CLI with its local environment configuration.

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dashboard |
| `npm run lint` | Run ESLint |
| `npm run build` | Create the production dashboard build |
| `npm run preview` | Preview the production build |
| `npm run seed:products` | Validate the catalog and seed Firestore |

## Dashboard and API

The dashboard requires a signed-in Firebase user whose
`users/{uid}` document has `role: "admin"`. It manages products, orders,
dealers, and service requests.

The Vercel API exposes:

- `POST /api/create-order` — validates cart items, calculates prices from
  Firestore, and creates a Razorpay order.
- `POST /api/verify-payment` — verifies the Razorpay signature and sends
  configured order notifications.
- `POST /api/submit-review` — validates and saves an eligible product review.
- `POST /api/update-order-status` — performs the authenticated order status
  update used by the admin dashboard.

API requests use Firebase ID-token bearer authentication. Firestore access is
controlled by [`firestore.rules`](./firestore.rules).

## Product catalog seeder

Copy the catalog spreadsheet and image map to:

- `scripts/data/products_sheet.xlsx`
- `scripts/data/image_urls.json`

Download a Firebase service-account JSON key and save it as
`scripts/serviceAccount.json`. This file is ignored by Git; do not commit or
print its contents.

Run from this project directory:

```powershell
node scripts/seed-products.mjs
```

The script validates 55 products (`P001`–`P055`) and their image URLs before
writing. It merges product documents and 80%-of-retail wholesale prices in
Firestore batches. Existing product creation timestamps are preserved on
reruns. The `posted` spreadsheet column is ignored. The script prints counts by
category and a short product preview after a successful seed.

## Deployment and configuration

Deploy the dashboard and `api/` functions with Vercel, using
`purifier-admin` as the project root. Add the server-side environment variables
listed in [the workspace configuration guide](../CONFIGURATION.md) to Vercel.
Set `ADMIN_WEB_ORIGIN` to the exact dashboard origin (or comma-separated
allowed origins) so the API can apply its CORS policy.

Keep local `.env` files and all private credentials out of version control.
