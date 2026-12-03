import { useEffect, useState } from 'react';
import AddressFields from '../../components/AddressFields';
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
  const { price, settings } = useSettings();
  const pickup = settings.shippingRates?.pickup;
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
  const [method, setMethod] = useState('delivery');
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const addr = customer.address;
  const needsAddress = method === 'delivery' && !addr.provinceCode && !addr.province;

  // Recalculate shipping whenever the address, method, cart or code changes.
  const quoteKey = JSON.stringify([method, addr.provinceCode, addr.cityCode, addr.islandGroup, items.map((i) => [i.productId, i.qty]), coupon?.code]);
  useEffect(() => {
    if (!items.length || needsAddress) {
      setQuote(null);
      return undefined;
    }
    setQuoting(true);
    const t = setTimeout(() => {
      api
        .post('/api/shipping/quote', { method, address: addr, couponCode: coupon?.code || '', items: items.map((i) => ({ productId: i.productId, qty: i.qty })) })
        .then(setQuote)
        .catch(() => setQuote(null))
        .finally(() => setQuoting(false));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  const shipping = quote?.fee ?? 0;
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
        saveDetails: remember && method === 'delivery',
        shippingMethod: method,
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

          {pickup?.enabled && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">How do you want to get your order?</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  ['delivery', 'Deliver to my address', 'Fee depends on your location'],
                  ['pickup', pickup.label || 'Store pickup', 'Free'],
                ].map(([id, label, hint]) => (
                  <label key={id} className={`flex cursor-pointer gap-3 rounded-md border p-4 ${method === id ? 'border-ink-950 ring-1 ring-ink-950' : 'border-ink-300'}`}>
                    <input type="radio" name="method" value={id} checked={method === id} onChange={() => setMethod(id)} className="mt-1" />
                    <span>
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-sm text-ink-500">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
              {method === 'pickup' && pickup.instructions && <p className="mt-3 text-sm text-ink-600">{pickup.instructions}</p>}
            </section>
          )}

          {method === 'delivery' && (
          <section className="card p-6">
            <h2 className="text-lg font-bold">Delivery address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="House no., street, building" className="sm:col-span-2">
                <input className="input" required autoComplete="address-line1" value={customer.address.line1} onChange={setAddr('line1')} />
              </Field>
              <AddressFields value={customer.address} onChange={(address) => setCustomer((x) => ({ ...x, address }))} required />
              <Field label="Order notes (optional)" className="sm:col-span-2">
                <textarea className="input min-h-24" placeholder="Landmarks, preferred delivery time, etc." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm text-ink-600">
              <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Save as my default delivery details
            </label>
          </section>
          )}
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
              <span className="text-ink-500">
                Shipping
                {quote && <span className="block text-xs">{quote.zone.name}{quote.zone.days ? ` · ${quote.zone.days}` : ''}</span>}
              </span>
              <span className="text-right font-semibold">
                {needsAddress ? <span className="font-normal text-ink-500">Choose your province</span> : quoting && !quote ? '...' : quote ? (quote.fee === 0 ? 'Free' : price(quote.fee)) : '-'}
                {quote?.subsidy > 0 && quote.fee > 0 && <span className="block text-xs font-normal text-emerald-700 line-through decoration-ink-400">{price(quote.original)}</span>}
              </span>
            </div>
            {quote?.subsidy > 0 && (
              <p className="text-xs text-emerald-700">We cover {price(quote.subsidy)} of your shipping.</p>
            )}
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
          <button className="btn-primary mt-6 w-full py-3.5 text-base" disabled={submitting || !quote || quoting}>
            {submitting ? 'Redirecting to payment...' : `Pay ${price(total)}`}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-400">🔒 Secure payment powered by Stripe</p>
        </aside>
      </form>
    </div>
  );
}
