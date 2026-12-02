# Padyak Bike Co. (bicycle store)

React (Vite + Tailwind) storefront, admin CMS, and a Node/Express API. The database is JSON files and payments go through Stripe Checkout.

## Run it

```bash
npm install            # installs root, server/ and client/
cp .env.example .env   # then add your Stripe test key
npm run seed           # sample data + photos (RESETS products, categories, orders, settings)
npm run dev            # API on :4000, site on http://localhost:5173
```

- Store: http://localhost:5173
- Admin: http://localhost:5173/admin (username `admin`, password `admin`; set `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `.env` before the first run, and change the password under Admin > Account)
- Customers: create an account at `/register`. Checkout requires login, and the session stays saved for 30 days.

## Where things live

| What | Where |
|---|---|
| Database (JSON) | `server/data/` holds `products`, `categories`, `orders`, `settings`, `users` (admins), `customers`, `subscribers` |
| Images | `server/uploads/<category-slug>/`, with one subfolder per category, plus `site/` for logo, slides and banners |
| Sample photos | `client/src/assets/images/` (credits in `CREDITS.md`). `npm run photos` copies them into `uploads/` without touching orders or customers |
| API routes | `server/routes/` |
| Storefront pages | `client/src/pages/shop/` |
| Admin pages | `client/src/pages/admin/` |

Image folders stay in sync automatically:
- Creating a category creates its folder.
- Moving a product to another category moves its photos.
- Renaming a category slug renames the folder and updates every link.
- Removed images are deleted when nothing uses them anymore. The Media library shows unused files.

Everything on the storefront can be edited in **Admin > Site content**: rotating announcement bar, hero slideshow, selling points, product rows, promo banners, services block, newsletter text, about, contact, social links, shipping fee and free-shipping threshold, and SEO.

**Admin > Customers** lists registered shoppers and newsletter subscribers.

## Stripe

1. Put your test secret key in `.env` as `STRIPE_SECRET_KEY=sk_test_...`.
2. Pay with test card `4242 4242 4242 4242`, any future date, any CVC.
3. The success page confirms the payment by itself. For webhooks too (recommended, and needed for expired sessions):
   ```bash
   stripe listen --forward-to localhost:4000/api/stripe/webhook
   ```
   Copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET`.

The server always recalculates prices and stock from the database, so the browser cart is never trusted. Stock is deducted only once payment succeeds.

## Production

`npm run build` and then `npm start`. The Express server serves the built site and the API from one port. Set `JWT_SECRET`, `CLIENT_URL`, and optionally `PUBLIC_URL` (https) so product images appear on the Stripe page.
