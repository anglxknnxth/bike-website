import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle } from '../../hooks';
import { EmptyState, ErrorBox, Field, Img } from '../../components/ui';

const SAVED_KEY = 'padyak_customer';
const EMPTY = { name: '', email: '', phone: '', address: { line1: '', barangay: '', city: '', province: '', zip: '' } };

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) || 'null');
    return saved ? { ...EMPTY, ...saved, address: { ...EMPTY.address, ...saved.address } } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export default function Checkout() {
  const { items, subtotal } = useCart();
  const { price, shippingFor, settings } = useSettings();
  const [customer, setCustomer] = useState(loadSaved);
  const [notes, setNotes] = useState('');
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  useDocumentTitle('Checkout', settings.storeName);

  const shipping = shippingFor(subtotal);
  const set = (k) => (e) => setCustomer((c) => ({ ...c, [k]: e.target.value }));
  const setAddr = (k) => (e) => setCustomer((c) => ({ ...c, address: { ...c.address, [k]: e.target.value } }));

  if (!items.length) {
    return (
      <div className="container-x py-16">
        <EmptyState title="Nothing to check out" text="Your cart is empty." action={<Link to="/shop" className="btn-primary">Shop bikes</Link>} />
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (remember) localStorage.setItem(SAVED_KEY, JSON.stringify(customer));
      else localStorage.removeItem(SAVED_KEY);
      const res = await api.post('/api/checkout', {
        customer,
        notes,
        items: items.map((i) => ({ productId: i.productId, qty: i.qty, color: i.color })),
      });
      window.location.href = res.url; // Stripe hosted checkout
    } catch (err) {
      setError(err);
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="container-x py-10">
      <h1 className="text-4xl font-extrabold">Checkout</h1>
      <p className="mt-2 text-ink-500">Enter your delivery details. You will pay securely on the next page.</p>

      <form onSubmit={submit} className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-8">
          <ErrorBox error={error} />
          <section className="card p-6">
            <h2 className="text-lg font-bold">Contact</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" className="sm:col-span-2">
                <input className="input" required autoComplete="name" value={customer.name} onChange={set('name')} />
              </Field>
              <Field label="Email" hint="We will send your receipt here">
                <input className="input" type="email" required autoComplete="email" value={customer.email} onChange={set('email')} />
              </Field>
              <Field label="Mobile number">
                <input className="input" type="tel" required autoComplete="tel" placeholder="09XX XXX XXXX" value={customer.phone} onChange={set('phone')} />
              </Field>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="text-lg font-bold">Delivery address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="House no., street, building" className="sm:col-span-2">
                <input className="input" required autoComplete="address-line1" value={customer.address.line1} onChange={setAddr('line1')} />
              </Field>
              <Field label="Barangay">
                <input className="input" value={customer.address.barangay} onChange={setAddr('barangay')} />
              </Field>
              <Field label="City / Municipality">
                <input className="input" required autoComplete="address-level2" value={customer.address.city} onChange={setAddr('city')} />
              </Field>
              <Field label="Province">
                <input className="input" required autoComplete="address-level1" value={customer.address.province} onChange={setAddr('province')} />
              </Field>
              <Field label="ZIP code">
                <input className="input" inputMode="numeric" autoComplete="postal-code" value={customer.address.zip} onChange={setAddr('zip')} />
              </Field>
              <Field label="Order notes (optional)" className="sm:col-span-2">
                <textarea className="input min-h-24" placeholder="Landmarks, preferred delivery time, etc." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm text-ink-600">
              <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Save my details on this device for next time
            </label>
          </section>
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-28">
          <h2 className="text-lg font-bold">Your order</h2>
          <ul className="mt-4 divide-y divide-ink-100">
            {items.map((i) => (
              <li key={i.key} className="flex items-center gap-3 py-3">
                <div className="relative">
                  <Img src={i.image} alt="" className="h-14 w-16 rounded-lg object-cover" />
                  <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink-900 px-1 text-[11px] font-bold text-white">{i.qty}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{i.name}</p>
                  {i.color && <p className="text-xs text-ink-500">{i.color}</p>}
                </div>
                <span className="text-sm font-semibold">{price(i.price * i.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-ink-100 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-500">Subtotal</span>
              <span className="font-semibold">{price(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-500">Shipping</span>
              <span className="font-semibold">{shipping === 0 ? 'Free' : price(shipping)}</span>
            </div>
            <div className="flex justify-between border-t border-ink-100 pt-3 text-lg font-extrabold">
              <span>Total</span>
              <span>{price(subtotal + shipping)}</span>
            </div>
          </div>
          <button className="btn-primary mt-6 w-full py-3.5 text-base" disabled={submitting}>
            {submitting ? 'Redirecting to payment...' : `Pay ${price(subtotal + shipping)}`}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-400">🔒 Secure payment powered by Stripe</p>
        </aside>
      </form>
    </div>
  );
}
