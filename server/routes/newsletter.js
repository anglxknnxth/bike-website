// Newsletter sign-ups from the storefront footer and homepage.
import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { httpError, isEmail, newId, str } from '../lib/util.js';

const router = Router();

router.post('/', async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  if (!isEmail(email)) throw httpError(400, 'Please enter a valid email');
  const added = await transact('subscribers', (list) => {
    if (list.some((s) => s.email === email)) return false;
    list.push({ id: newId(), email, createdAt: new Date().toISOString() });
    return true;
  });
  res.json({ ok: true, alreadySubscribed: !added });
});

router.get('/', requireAdmin, allow(...MANAGERS), async (req, res) => {
  res.json((await read('subscribers')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

router.delete('/:id', requireAdmin, allow(...MANAGERS), async (req, res) => {
  await logActivity(req, 'subscriber.delete', { type: 'subscriber', id: req.params.id });
  await transact('subscribers', (list) => {
    const i = list.findIndex((s) => s.id === req.params.id);
    if (i >= 0) list.splice(i, 1);
  });
  res.json({ ok: true });
});

export default router;
