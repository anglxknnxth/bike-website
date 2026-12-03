// Owner-only system tools: backups and the activity log.
import { Router } from 'express';
import { read } from '../lib/jsonDb.js';
import { allow, OWNER, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { backupPath, createBackup, listBackups, restoreBackup } from '../lib/backup.js';
import { httpError, int, str } from '../lib/util.js';

const router = Router();
router.use(requireAdmin, allow(...OWNER));

router.get('/backups', async (req, res) => {
  res.json(await listBackups());
});

router.post('/backups', async (req, res) => {
  const file = await createBackup('manual');
  await logActivity(req, 'backup.create', { type: 'backup', id: file, label: file });
  res.status(201).json({ name: file });
});

router.get('/backups/:name', async (req, res) => {
  const file = backupPath(req.params.name);
  if (!file) throw httpError(400, 'Invalid backup name');
  res.download(file, req.params.name, (err) => err && !res.headersSent && res.status(404).json({ error: 'Backup not found' }));
});

router.post('/backups/:name/restore', async (req, res) => {
  if (req.body.confirm !== 'RESTORE') throw httpError(400, 'Type RESTORE to confirm');
  const result = await restoreBackup(req.params.name);
  await logActivity(req, 'backup.restore', { type: 'backup', id: req.params.name, label: req.params.name }, `Safety copy: ${result.safety}`);
  res.json(result);
});

router.get('/activity', async (req, res) => {
  let list = await read('activity');
  const q = str(req.query.q).toLowerCase();
  if (req.query.user) list = list.filter((a) => a.user === req.query.user);
  if (req.query.type) list = list.filter((a) => a.action.startsWith(`${req.query.type}.`));
  if (q) list = list.filter((a) => [a.action, a.user, a.target?.label, a.details].join(' ').toLowerCase().includes(q));
  const limit = Math.min(int(req.query.limit, 200) || 200, 1000);
  res.json(list.reverse().slice(0, limit));
});

export default router;
