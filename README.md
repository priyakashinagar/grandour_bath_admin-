# Grandeur Bath Admin Panel

Admin panel for the Grandeur Bath store, in the same gold theme as the website. React + Vite + Ant Design + Tailwind.
It talks to the backend API (**eshop.Grandeurbath_backend**, local folder `../grandeurbath-backend`); only accounts
with role `admin` can log in.

## Run locally

```bash
npm install
npm run dev          # http://localhost:5174
```

Start the backend first (`npm run dev` in the backend folder, port 5000). Vite forwards `/api` and `/uploads` to it.
To try it without a database: `npm run dev:memory` in the backend folder, then log in with
`admin@grandeurbath.local` / `admin12345` (test data, resets when the backend stops).
To use another backend: `API_PROXY=http://localhost:5100 npm run dev`.

## Deploy on Vercel

- Framework preset Vite, build `npm run build`, output `dist` (already in `vercel.json`).
- Production builds call `https://eshop-grandeurbath-backend-6sg3.vercel.app` (`src/api.js`). Set `VITE_API_URL`
  in Vercel to use another backend address.
- The first admin is created by the backend's `npm run seed` from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. More admins can
  be added from Customers > Make admin.

## Screens

Every screen keeps its title, buttons and number cards fixed at the top; only the list below scrolls.

| Screen | What it does | Backend API |
|---|---|---|
| Dashboard | Revenue, orders, customers, last 30 days chart, low stock, recent orders | `GET /admin/dashboard` |
| Orders | Filter, search, export; order details, status update with courier/AWB/tracking link, dispatch (party transport or freight to pay, with WhatsApp message), refund, invoice, history | `/admin/orders`, `/admin/orders/:id/status`, `/admin/orders/:id/dispatch`, `/admin/orders/:id/refund`, `/admin/logs/timeline/order/:id` |
| Returns & Refunds | Approve / reject, mark received (stock back), refund | `/admin/returns` |
| Coupons | Add, edit, pause, delete | `/admin/coupons` |
| Products | Add / edit with photos and video upload, show or hide on website (one or many), delete, CSV import and export | `/admin/products`, `/admin/products-visibility`, `/admin/products/import`, `/admin/uploads` |
| Categories, Brands, Banners | Add, edit, hide, delete; banners can have start and end dates | `/admin/categories`, `/admin/brands`, `/admin/banners` |
| Customers | Search, block / unblock, make or remove admin, export | `/admin/users` |
| Reviews | Hide / show, delete | `/admin/reviews` |
| Questions | Answer (shown on the product page), delete | `/admin/questions` |
| Enquiries | Contact and bulk quote requests, status, export | `/admin/enquiries` |
| Subscribers | Newsletter list, export | `/admin/subscribers` |
| Store Settings | Free delivery limit, delivery charge, COD limit, GST, return days, product limit, top bar text, blocked pincodes | `/admin/settings` |
| Website Content | Company details (form); FAQs, policies, testimonials and home page sections (JSON, checked by the backend) | `/admin/content` |
| Activity Logs | Business events, API calls, 7 day summary | `/admin/logs/*` |

## Code

- `src/api.js`: every backend call; the login token is kept in localStorage (`gb-admin-token`)
- `src/components/Page.jsx`: page frame with the fixed top area and the `Stat` cards
- `src/components/Layout.jsx`: sidebar menu and top bar
- `src/pages/*`: one file per screen (Catalog = categories/brands/banners, Community = reviews/questions/enquiries/subscribers)

Uploaded images are stored by the backend in `UPLOAD_DIR`. On Vercel that folder is temporary, so for real use run the
backend on a host with a disk (Render, Railway) or move uploads to cloud storage.
