import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useCustomer } from '../../context/CustomerContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle, useFetch } from '../../hooks';
import { EmptyState, ErrorBox, Field, Img, Spinner, StatusBadge } from '../../components/ui';

const TABS = [
  { id: 'orders', label: 'My orders' },
  { id: 'profile', label: 'Profile & address' },
  { id: 'password', label: 'Password' },
];

function Orders() {
  const { data: orders, error, reload } = useFetch('/api/account/orders');
  const { price } = useSettings();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!orders) return <Spinner />;
  if (!orders.length) {
    return <EmptyState title="No orders yet" text="When you place an order it will show up here." action={<Link to="/shop" className="btn-primary">Start shopping</Link>} />;
  }
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link to={`/account/orders/${o.orderNumber}`} className="card flex flex-wrap items-center gap-4 p-4 transition hover:border-ink-900">
            <div className="flex -space-x-3">
              {o.items.slice(0, 3).map((i, idx) => (
                <Img key={idx} src={i.image} alt="" className="h-12 w-12 rounded border-2 border-white object-cover" />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-sm font-bold">{o.orderNumber}</p>
              <p className="text-xs text-ink-500">
                {formatDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.qty, 0)} item(s)
              </p>
            </div>
            <StatusBadge status={o.status} />
            <span className="w-28 text-right font-bold">{price(o.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Profile() {
  const { customer, updateProfile } = useCustomer();
  const [form, setForm] = useState({ name: customer.name, phone: customer.phone, address: { ...customer.address } });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setAddr = (k) => (e) => setForm((f) => ({ ...f, address: { ...f.address, [k]: e.target.value } }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateProfile(form);
      toast.success('Details saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card max-w-2xl space-y-6 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" className="sm:col-span-2">
          <input className="input" required value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Email" hint="Your login email cannot be changed">
          <input className="input bg-ink-50 text-ink-500" value={customer.email} readOnly />
        </Field>
        <Field label="Mobile number">
          <input className="input" type="tel" placeholder="09XX XXX XXXX" value={form.phone} onChange={set('phone')} />
        </Field>
      </div>
      <div>
        <h3 className="heading text-sm">Default delivery address</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="House no., street, building" className="sm:col-span-2">
            <input className="input" value={form.address.line1} onChange={setAddr('line1')} />
          </Field>
          <Field label="Barangay">
            <input className="input" value={form.address.barangay} onChange={setAddr('barangay')} />
          </Field>
          <Field label="City / Municipality">
            <input className="input" value={form.address.city} onChange={setAddr('city')} />
          </Field>
          <Field label="Province">
            <input className="input" value={form.address.province} onChange={setAddr('province')} />
          </Field>
          <Field label="ZIP code">
            <input className="input" inputMode="numeric" value={form.address.zip} onChange={setAddr('zip')} />
          </Field>
        </div>
      </div>
      <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save details'}</button>
    </form>
  );
}

function Password() {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (form.next !== form.confirm) return toast.error('New passwords do not match');
    setBusy(true);
    try {
      await api.put('/api/account/password', { current: form.current, next: form.next });
      toast.success('Password changed');
      setForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const input = (k, auto, extra = {}) => (
    <input className="input" type="password" required autoComplete={auto} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...extra} />
  );
  return (
    <form onSubmit={submit} className="card max-w-md space-y-4 p-6">
      <Field label="Current password">{input('current', 'current-password')}</Field>
      <Field label="New password" hint="At least 8 characters">{input('next', 'new-password', { minLength: 8 })}</Field>
      <Field label="Confirm new password">{input('confirm', 'new-password')}</Field>
      <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Change password'}</button>
    </form>
  );
}

export default function Account() {
  const { customer, logout } = useCustomer();
  const { settings } = useSettings();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'orders';
  useDocumentTitle('My account', settings.storeName);

  return (
    <div className="container-x py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink-200 pb-6">
        <div>
          <p className="eyebrow">My account</p>
          <h1 className="heading mt-1 text-4xl">Hi, {customer.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-ink-500">{customer.email}</p>
        </div>
        <button
          className="btn-outline"
          onClick={() => {
            logout();
            toast.success('Logged out');
            navigate('/');
          }}
        >
          Log out
        </button>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setParams(t.id === 'orders' ? {} : { tab: t.id })}
              className={`whitespace-nowrap rounded px-4 py-2.5 text-left text-sm font-semibold uppercase tracking-wide ${tab === t.id ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-ink-100'}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div>
          {tab === 'orders' && <Orders />}
          {tab === 'profile' && <Profile />}
          {tab === 'password' && <Password />}
        </div>
      </div>
    </div>
  );
}
