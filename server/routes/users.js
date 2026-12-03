// Staff accounts (owner only): add, edit role, disable, reset password, remove.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { read, transact } from '../lib/jsonDb.js';
import { ADMIN_ROLES, adminRoleOf, allow, OWNER, requireAdmin } from '../lib/auth.js';
import { logActivity } from '../lib/activity.js';
import { bool, httpError, isEmail, newId, str } from '../lib/util.js';

const router = Router();
router.use(requireAdmin, allow(...OWNER));

const view = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  name: u.name,
  adminRole: adminRoleOf(u),
  disabled: Boolean(u.disabled),
  lastLoginAt: u.lastLoginAt || null,
  createdAt: u.createdAt,
});

const activeOwners = (users) => users.filter((u) => adminRoleOf(u) === 'owner' && !u.disabled);

router.get('/', async (req, res) => {
  res.json((await read('users')).map(view));
});

router.post('/', async (req, res) => {
  const username = str(req.body.username, 40).toLowerCase();
  const email = str(req.body.email, 120).toLowerCase();
  const name = str(req.body.name, 80);
  const adminRole = ADMIN_ROLES.includes(req.body.adminRole) ? req.body.adminRole : 'staff';
  const password = String(req.body.password || '');
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw httpError(400, 'Username: 3 to 40 letters, numbers, dot, dash or underscore');
  if (!name) throw httpError(400, 'Enter a name');
  if (email && !isEmail(email)) throw httpError(400, 'Enter a valid email or leave it empty');
  if (password.length < 8) throw httpError(400, 'Password must be at least 8 characters');
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await transact('users', (users) => {
    if (users.some((u) => u.username === username)) throw httpError(409, 'That username is taken');
    if (email && users.some((u) => u.email === email)) throw httpError(409, 'That email is already used');
    const u = { id: newId(), username, email, name, role: 'admin', adminRole, passwordHash, createdAt: new Date().toISOString() };
    users.push(u);
    return u;
  });
  await logActivity(req, 'user.create', { type: 'user', id: user.id, label: username }, `Role: ${adminRole}`);
  res.status(201).json(view(user));
});

router.patch('/:id', async (req, res) => {
  const changes = [];
  const passwordHash = req.body.password ? await bcrypt.hash(String(req.body.password), 10) : null;
  if (req.body.password && String(req.body.password).length < 8) throw httpError(400, 'Password must be at least 8 characters');
  const user = await transact('users', (users) => {
    const u = users.find((x) => x.id === req.params.id);
    if (!u) throw httpError(404, 'User not found');
    const wasOwner = adminRoleOf(u) === 'owner' && !u.disabled;
    if (req.body.name !== undefined) u.name = str(req.body.name, 80) || u.name;
    if (req.body.email !== undefined) {
      const email = str(req.body.email, 120).toLowerCase();
      if (email && !isEmail(email)) throw httpError(400, 'Enter a valid email');
      u.email = email;
    }
    if (req.body.adminRole !== undefined && ADMIN_ROLES.includes(req.body.adminRole) && req.body.adminRole !== adminRoleOf(u)) {
      changes.push(`role ${adminRoleOf(u)} → ${req.body.adminRole}`);
      u.adminRole = req.body.adminRole;
    }
    if (req.body.disabled !== undefined && bool(req.body.disabled) !== Boolean(u.disabled)) {
      if (u.id === req.user.sub) throw httpError(400, 'You cannot disable your own account');
      u.disabled = bool(req.body.disabled);
      changes.push(u.disabled ? 'disabled' : 'enabled');
    }
    if (passwordHash) {
      u.passwordHash = passwordHash;
      changes.push('password reset');
    }
    if (wasOwner && activeOwners(users).length === 0) throw httpError(400, 'The store needs at least one active owner');
    u.updatedAt = new Date().toISOString();
    return u;
  });
  await logActivity(req, 'user.update', { type: 'user', id: user.id, label: user.username }, changes.join(', '));
  res.json(view(user));
});

router.delete('/:id', async (req, res) => {
  if (req.params.id === req.user.sub) throw httpError(400, 'You cannot delete your own account');
  const removed = await transact('users', (users) => {
    const i = users.findIndex((x) => x.id === req.params.id);
    if (i < 0) throw httpError(404, 'User not found');
    const [u] = users.splice(i, 1);
    if (activeOwners(users).length === 0) throw httpError(400, 'The store needs at least one active owner');
    return u;
  });
  await logActivity(req, 'user.delete', { type: 'user', id: removed.id, label: removed.username });
  res.json({ ok: true });
});

export default router;
