import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { read, transact } from '../lib/jsonDb.js';
import { adminRoleOf, requireAdmin, signToken, usesDefaultPassword } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { httpError, str } from '../lib/util.js';

const router = Router();

const publicUser = async (user) => ({
  id: user.id,
  username: user.username,
  email: user.email,
  name: user.name,
  adminRole: adminRoleOf(user),
  defaultPassword: await usesDefaultPassword(user),
});

router.post('/login', async (req, res) => {
  // Admins log in with their username (or email).
  const login = str(req.body.username || req.body.email).toLowerCase();
  const password = String(req.body.password || '');
  const user = (await read('users')).find((u) => u.username === login || u.email === login);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw httpError(401, 'Wrong username or password');
  if (user.disabled) throw httpError(403, 'This admin account has been disabled');
  await transact('users', (users) => {
    const u = users.find((x) => x.id === user.id);
    if (u) u.lastLoginAt = new Date().toISOString();
  });
  await logActivity({ user: { sub: user.id, username: user.username, adminRole: adminRoleOf(user) }, ip: req.ip }, 'auth.login', { type: 'user', id: user.id, label: user.username });
  res.json({ token: signToken(user), user: await publicUser(user) });
});

router.get('/me', requireAdmin, async (req, res) => {
  const user = (await read('users')).find((u) => u.id === req.user.sub);
  if (!user) throw httpError(401, 'Account not found');
  res.json(await publicUser(user));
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
  await logActivity(req, 'auth.password', { type: 'user', id: user.id, label: user.username });
  res.json({ ok: true });
});

export default router;
