import { Router } from 'express';
import { read, transact } from '../lib/jsonDb.js';
import { allow, MANAGERS, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { httpError } from '../lib/util.js';
import { deleteIfUnused, parseUrl } from '../lib/files.js';
import { withDefaults } from '../lib/siteDefaults.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json(withDefaults(await read('settings')));
});

function collectUploads(value, out = new Set()) {
  if (typeof value === 'string') {
    if (parseUrl(value)) out.add(value);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectUploads(v, out);
  }
  return out;
}

// The CMS sends the whole settings object back. Any image no longer used anywhere gets cleaned up.
router.put('/', requireAdmin, allow(...MANAGERS), async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'Invalid settings');
  if (JSON.stringify(body).length > 200_000) throw httpError(413, 'Settings are too large');
  let before = new Set();
  const saved = await transact('settings', (s) => {
    before = collectUploads(s);
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, body, { updatedAt: new Date().toISOString() });
    return s;
  });
  const after = collectUploads(saved);
  await deleteIfUnused([...before].filter((u) => !after.has(u)));
  await logActivity(req, 'settings.update', { type: 'settings', label: 'Site content' });
  res.json(withDefaults(saved));
});

export default router;
