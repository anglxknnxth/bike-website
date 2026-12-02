import Stripe from 'stripe';

let client = null;

export function getStripe() {
  const key = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!key || key.endsWith('xxx')) return null;
  if (!client) client = new Stripe(key);
  return client;
}
