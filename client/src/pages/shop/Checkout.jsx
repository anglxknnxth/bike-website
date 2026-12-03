import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';
import { useCustomer } from '../../context/CustomerContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle } from '../../hooks';
import { EmptyState, ErrorBox, Field, Img } from '../../components/ui';

const EMPTY_ADDRESS = { line1: '', barangay: '', city: '', province: '', zip: '' };

// Prefill from the logged-in account's saved details.
const fromAccount = (c) => ({ name: c.name || '', email: c.email, phone: c.phone || '', address: { ...EMPTY_ADDRESS, ...(c.address || {}) } });

export default function Checkout() {
  const { items, subtotal } = useCart();
  const { price, shippingFor, settings } = useSettings();
  const { customer: account, refresh } = useCustomer();
  const [customer, setCustomer] = useState(() => fromAccount(account));
  const [notes, setNotes] = useState('');
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [code, setCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [checking, setChecking] = useState(false);
  useDocumentTitle('Checkout', settings.storeName);

  // The discount is recomputed from the coupon rule so it follows cart changes; the server re-checks on payment.
  const discount = !coupon ? 0 : coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.type === 'fixed' ? Math.min(coupon.value, subtotal) : 0;
  const shipping = coupon?.freeShipping ? 0 : shippingFor(subtotal - discount);
  const total = subtotal - discount + shipping;

  const applyCode = async () => {
    if (!code.trim()) return;
    setChecking(true);
    setCouponError('');
    try {
      setCoupon(await api.post('/api/coupons/check', { code, subtotal }));
    } catch (err) {
      setCoupon(null);
      setCouponError(err.message);
    } finally {
      setChecking(false);
    }
  };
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
      const res = await api.post('/api/checkout', {
        customer,
        notes,
        saveDetails: remember,
        couponCode: coupon?.code || '',
        items: items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: i.qty, color: i.color })),
      });
      if (remember) await refresh().catch(() => {});
      window.location.href = res.url; // Stripe hosted checkout
    } catch (err) {
      setError(err);
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="container-x py-10">
      <h1 className="heading text-5xl sm:text-6xl">Checkout</h1>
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
              <Field label="Email" hint="Your receipt goes to your account email">
                <input className="input bg-ink-50 text-ink-500" type="email" value={customer.email} readOnly />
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
              Save as my default delivery details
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
                  {(i.color || i.size) && <p className="text-xs text-ink-500">{[i.color, i.size].filter(Boolean).join(' / ')}</p>}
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
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({coupon.code})</span>
                <span className="font-semibold">-{price(discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-ink-500">Shipping</span>
              <span className="font-semibold">{shipping === 0 ? 'Free' : price(shipping)}</span>
            </div>
            <div className="flex justify-between border-t border-ink-100 pt-3 text-lg font-extrabold">
              <span>Total</span>
              <span>{price(total)}</span>
            </div>
          </div>
          <div className="mt-5 border-t border-ink-100 pt-4">
            {coupon ? (
              <div className="flex items-center justify-between rounded-[3px] bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <span><b>{coupon.code}</b> · {coupon.description}</span>
                <button type="button" className="text-xs font-semibold underline" onClick={() => { setCoupon(null); setCode(''); }}>Remove</button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  className="input uppercase"
                  placeholder="Discount code"
                  aria-label="Discount code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyCode();
                    }
                  }}
                />
                <button type="button" className="btn-outline shrink-0" onClick={applyCode} disabled={checking || !code.trim()}>
                  {checking ? '...' : 'Apply'}
                </button>
              </div>
            )}
            {couponError && <p className="mt-2 text-xs text-red-600">{couponError}</p>}
          </div>
          <button className="btn-primary mt-6 w-full py-3.5 text-base" disabled={submitting}>
            {submitting ? 'Redirecting to payment...' : `Pay ${price(total)}`}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-400">🔒 Secure payment powered by Stripe</p>
        </aside>
      </form>
    </div>
  );
}
