import './env.js';
import express from 'express';
import cors from 'cors';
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

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.disable('x-powered-by');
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
