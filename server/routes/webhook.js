// Stripe webhook. Mounted with express.raw() so the signature can be verified.
// Local dev: stripe listen --forward-to localhost:4000/api/stripe/webhook
import { Router } from 'express';
import { getStripe } from '../lib/stripe.js';
import { markOrderCancelled, markOrderPaid } from '../lib/orders.js';

const router = Router();

router.post('/', async (req, res) => {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret || secret.endsWith('xxx')) return res.status(400).send('Webhook not configured');

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], secret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  const session = event.data.object;
  const orderId = session?.metadata?.orderId;
  if (orderId) {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        if (session.payment_status === 'paid') await markOrderPaid(orderId, session);
        break;
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed':
        await markOrderCancelled(orderId);
        break;
      default:
        break;
    }
  }
  res.json({ received: true });
});

export default router;
