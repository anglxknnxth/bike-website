import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { read, transact } from '../lib/jsonDb.js';
import { requireAdmin, signToken } from '../lib/auth.js';
import { httpError, str } from '../lib/util.js';

const router = Router();

router.post('/login', async (req, res) => {
  // Admins log in with their username (or email).
  const login = str(req.body.username || req.body.email).toLowerCase();
  const password = String(req.body.password || '');
  const user = (await read('users')).find((u) => u.username === login || u.email === login);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw httpError(401, 'Wrong email or password');
  }
  res.json({ token: signToken(user), user: { id: user.id, username: user.username, email: user.email, name: user.name } });
});

router.get('/me', requireAdmin, async (req, res) => {
  const user = (await read('users')).find((u) => u.id === req.user.sub);
  if (!user) throw httpError(401, 'Account not found');
  res.json({ id: user.id, username: user.username, email: user.email, name: user.name });
});

router.put('/password', requireAdmin, async (req, res) => {
  const current = String(req.body.current || '');
  const next = String(req.body.next || '');
  if (next.length < 4) throw httpError(400, 'New password must be at least 4 characters');
  const user = (await read('users')).find((u) => u.id === req.user.sub);
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) throw httpError(400, 'Current password is wrong');
  const hash = await bcrypt.hash(next, 10);
  await transact('users', (users) => {
    const u = users.find((x) => x.id === user.id);
    u.passwordHash = hash;
  });
  res.json({ ok: true });
});

export default router;
