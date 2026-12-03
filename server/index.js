import './env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { CLIENT_DIST, UPLOADS_DIR } from './lib/paths.js';
import { ensureAdmin, warnIfInsecure } from './lib/auth.js';
import { ensureFolder, SITE_FOLDER } from './lib/files.js';
import { read } from './lib/jsonDb.js';
import { getStripe } from './lib/stripe.js';
import authRouter from './routes/auth.js';
import accountRouter from './routes/account.js';
import customersRouter from './routes/customers.js';
import newsletterRouter from './routes/newsletter.js';
import categoriesRouter from './routes/categories.js';
import productsRouter from './routes/products.js';
import settingsRouter from './routes/settings.js';
import mediaRouter from './routes/media.js';
import ordersRouter from './routes/orders.js';
import checkoutRouter from './routes/checkout.js';
import webhookRouter from './routes/webhook.js';
import usersRouter from './routes/users.js';
import systemRouter from './routes/system.js';
import ridersRouter from './routes/riders.js';
import locationsRouter from './routes/locations.js';
import shippingRouter from './routes/shipping.js';
import reviewsRouter from './routes/reviews.js';
import { ensureShippingClasses } from './lib/shipping.js';
import couponsRouter from './routes/coupons.js';
import reportsRouter from './routes/reports.js';
import pagesRouter, { ensurePages } from './routes/pages.js';
import { scheduleDailyBackups } from './lib/backup.js';
import { migrateVariants } from './lib/variants.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"],
        frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com'],
        formAction: ["'self'", 'https://checkout.stripe.com'],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-site' },
  }),
);

// Slow down password guessing and sign-up spam.
const limiter = (max, minutes, message) => rateLimit({ windowMs: minutes * 60 * 1000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message } });
const reviewLimit = limiter(20, 60, 'Too many reviews from this network. Please try again later.');
const loginLimit = limiter(10, 15, 'Too many login attempts. Please wait 15 minutes and try again.');
app.use('/api/auth/login', loginLimit);
app.use('/api/account/login', loginLimit);
app.use('/api/account/register', limiter(10, 60, 'Too many sign-ups from this network. Please try again later.'));
app.use('/api/reviews', (req, res, next) => (req.method === 'POST' ? reviewLimit(req, res, next) : next()));
app.use('/api/shipping/quote', limiter(120, 15, 'Too many requests. Please wait a moment.'));
app.use('/api/coupons/check', limiter(30, 15, 'Too many code attempts. Please wait a few minutes.'));
app.use('/api/newsletter', limiter(20, 60, 'Too many requests. Please try again later.'));
app.use(cors({ origin: process.env.CLIENT_URL || true }));

// Stripe needs the raw body to verify signatures, so this goes before express.json().
app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }), webhookRouter);
app.use(express.json({ limit: '1mb' }));

app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '1d', fallthrough: false }));

app.get('/api/health', (req, res) => res.json({ ok: true, stripe: Boolean(getStripe()) }));
app.use('/api/auth', authRouter);
app.use('/api/account', accountRouter);
app.use('/api/customers', customersRouter);
app.use('/api/newsletter', newsletterRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/products', productsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/media', mediaRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/checkout', checkoutRouter);
app.use('/api/users', usersRouter);
app.use('/api/system', systemRouter);
app.use('/api/riders', ridersRouter);
app.use('/api/locations', locationsRouter);
app.use('/api/shipping', shippingRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/pages', pagesRouter);

// ---------- SEO ----------
const siteUrl = () => (process.env.PUBLIC_URL || process.env.CLIENT_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *
Disallow: /admin
Disallow: /account
Disallow: /checkout
Disallow: /cart
Sitemap: ${siteUrl()}/sitemap.xml
`);
});
app.get('/sitemap.xml', async (req, res) => {
  const [products, categories, pages] = await Promise.all([read('products'), read('categories'), read('pages')]);
  const base = siteUrl();
  const url = (loc, lastmod, priority) => `  <url><loc>${base}${loc}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}<priority>${priority}</priority></url>`;
  const urls = [
    url('/', null, '1.0'),
    url('/shop', null, '0.9'),
    ...categories.map((c) => url(`/shop?category=${encodeURIComponent(c.slug)}`, c.updatedAt || c.createdAt, '0.8')),
    ...products.filter((p) => p.active).map((p) => url(`/product/${encodeURIComponent(p.slug)}`, p.updatedAt || p.createdAt, '0.7')),
    ...pages.filter((p) => p.published).map((p) => url(`/page/${encodeURIComponent(p.slug)}`, p.updatedAt, '0.4')),
    url('/about', null, '0.4'),
    url('/contact', null, '0.4'),
  ].map((u) => u.replace(/&/g, '&amp;').replace(/&amp;amp;/g, '&amp;'));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`);
});
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Production: serve the built React app (npm run build) from the same server.
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  if (err.name === 'MulterError') {
    status = 400;
    if (err.code === 'LIMIT_FILE_SIZE') message = 'Image is too large (max 8 MB)';
  }
  if (status === 404 && req.path.startsWith('/uploads')) message = 'Image not found';
  if (!err.status && !err.statusCode) console.error(err);
  res.status(status).json({ error: status >= 500 && process.env.NODE_ENV === 'production' ? 'Server error' : message });
});

async function start() {
  warnIfInsecure();
  await ensureAdmin();
  // Older admin accounts get the owner role written down explicitly.
  await (await import('./lib/jsonDb.js')).transact('users', (users) => {
    for (const u of users) if (!u.adminRole) u.adminRole = 'owner';
  });
  await migrateVariants();
  await ensureShippingClasses();
  await ensurePages();
  scheduleDailyBackups();
  await ensureFolder(SITE_FOLDER);
  for (const c of await read('categories')) await ensureFolder(c.slug);
  app.listen(PORT, () => {
    console.log(`[server] API running on http://localhost:${PORT}`);
    if (!getStripe()) console.warn('[server] STRIPE_SECRET_KEY not set. Checkout will be disabled until you add it to .env');
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
