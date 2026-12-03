// Customer accounts: register, login, profile, saved address and order history.
// Customers live in data/customers.json, separate from admin users.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { read, transact } from '../lib/jsonDb.js';
import { requireCustomer, signCustomerToken } from '../lib/auth.js';
import { publicOrder } from '../lib/orders.js';
import { httpError, isEmail, newId, str } from '../lib/util.js';

const router = Router();

const EMPTY_ADDRESS = { line1: '', barangay: '', city: '', province: '', zip: '' };

export function publicCustomer(c) {
  return { id: c.id, name: c.name, email: c.email, phone: c.phone || '', address: { ...EMPTY_ADDRESS, ...(c.address || {}) }, createdAt: c.createdAt };
}

export function parseAddress(a = {}) {
  return {
    line1: str(a.line1, 200),
    barangay: str(a.barangay, 100),
    city: str(a.city, 100),
    province: str(a.province, 100),
    zip: str(a.zip, 10),
    // PSGC codes from the address dropdowns (used later for shipping zones).
    provinceCode: /^\d{9}$/.test(String(a.provinceCode || '')) ? String(a.provinceCode) : '',
    cityCode: /^\d{9}$/.test(String(a.cityCode || '')) ? String(a.cityCode) : '',
    barangayCode: /^\d{9}$/.test(String(a.barangayCode || '')) ? String(a.barangayCode) : '',
    islandGroup: ['luzon', 'visayas', 'mindanao'].includes(a.islandGroup) ? a.islandGroup : '',
  };
}

async function findCustomer(id) {
  const c = (await read('customers')).find((x) => x.id === id);
  if (!c) throw httpError(401, 'Account not found, please log in again');
  return c;
}

router.post('/register', async (req, res) => {
  const name = str(req.body.name, 100);
  const email = str(req.body.email, 120).toLowerCase();
  const phone = str(req.body.phone, 30);
  const password = String(req.body.password || '');
  if (!name) throw httpError(400, 'Please enter your name');
  if (!isEmail(email)) throw httpError(400, 'Please enter a valid email');
  if (password.length < 8) throw httpError(400, 'Password must be at least 8 characters');
  const passwordHash = await bcrypt.hash(password, 10);
  const customer = await transact('customers', (list) => {
    if (list.some((c) => c.email === email)) throw httpError(409, 'An account with this email already exists. Please log in.');
    const c = { id: newId(), name, email, phone, address: { ...EMPTY_ADDRESS }, passwordHash, createdAt: new Date().toISOString() };
    list.push(c);
    return c;
  });
  res.status(201).json({ token: signCustomerToken(customer), customer: publicCustomer(customer) });
});

router.post('/login', async (req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');
  const customer = (await read('customers')).find((c) => c.email === email);
  if (!customer || !(await bcrypt.compare(password, customer.passwordHash))) throw httpError(401, 'Wrong email or password');
  if (customer.disabled) throw httpError(403, 'This account has been disabled. Please contact the store.');
  res.json({ token: signCustomerToken(customer), customer: publicCustomer(customer) });
});

router.get('/me', requireCustomer, async (req, res) => {
  res.json(publicCustomer(await findCustomer(req.user.sub)));
});

router.put('/me', requireCustomer, async (req, res) => {
  const name = str(req.body.name, 100);
  if (!name) throw httpError(400, 'Please enter your name');
  const updated = await transact('customers', (list) => {
    const c = list.find((x) => x.id === req.user.sub);
    if (!c) throw httpError(401, 'Account not found, please log in again');
    c.name = name;
    c.phone = str(req.body.phone, 30);
    if (req.body.address) c.address = parseAddress(req.body.address);
    c.updatedAt = new Date().toISOString();
    return c;
  });
  res.json(publicCustomer(updated));
});

router.put('/password', requireCustomer, async (req, res) => {
  const current = String(req.body.current || '');
  const next = String(req.body.next || '');
  if (next.length < 8) throw httpError(400, 'New password must be at least 8 characters');
  const customer = await findCustomer(req.user.sub);
  if (!(await bcrypt.compare(current, customer.passwordHash))) throw httpError(400, 'Current password is wrong');
  const hash = await bcrypt.hash(next, 10);
  await transact('customers', (list) => {
    const c = list.find((x) => x.id === customer.id);
    if (c) c.passwordHash = hash;
  });
  res.json({ ok: true });
});

router.get('/orders', requireCustomer, async (req, res) => {
  const orders = (await read('orders'))
    .filter((o) => o.customerId === req.user.sub)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicOrder);
  res.json(orders);
});

router.get('/orders/:orderNumber', requireCustomer, async (req, res) => {
  const number = String(req.params.orderNumber).toUpperCase();
  const order = (await read('orders')).find((o) => o.customerId === req.user.sub && o.orderNumber === number);
  if (!order) throw httpError(404, 'Order not found');
  res.json(publicOrder(order));
});

export default router;
