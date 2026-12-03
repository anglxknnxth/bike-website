// The store's own delivery riders (in-house delivery, no third-party courier).
// Kept out of the public settings so rider phone numbers are not exposed.
import { Router } from 'express';
import { read, replace } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { bool, httpError, newId, str } from '../lib/util.js';

const router = Router();
router.use(requireAdmin);

router.get('/', async (req, res) => {
  res.json(await read('riders'));
});

// Saves the whole list (add, edit, remove in one go).
router.put('/', allow(...MANAGERS), async (req, res) => {
  if (!Array.isArray(req.body)) throw httpError(400, 'Send a list of riders');
  const riders = req.body.slice(0, 50).map((r) => ({
    id: typeof r?.id === 'string' && /^[a-z0-9]{6,20}$/.test(r.id) ? r.id : newId(),
    name: str(r?.name, 80),
    phone: str(r?.phone, 30),
    plate: str(r?.plate, 20),
    vehicle: str(r?.vehicle, 40),
    active: r?.active === undefined ? true : bool(r.active),
  }));
  if (riders.some((r) => !r.name)) throw httpError(400, 'Every rider needs a name');
  await replace('riders', riders);
  await logActivity(req, 'rider.update', { type: 'rider', label: `${riders.length} riders` });
  res.json(riders);
});

export default router;
