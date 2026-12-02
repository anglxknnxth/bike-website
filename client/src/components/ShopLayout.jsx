import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useCart } from '../context/CartContext';
import { useFetch } from '../hooks';
import { BikeIcon, Img, QtyStepper, Spinner } from './ui';

function Logo() {
  const { settings } = useSettings();
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2">
      {settings.logo ? (
        <img src={settings.logo} alt={settings.storeName} className="h-9 w-auto" />
      ) : (
        <>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
            <BikeIcon className="h-6 w-6" />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight">{settings.storeName || 'Bike Shop'}</span>
        </>
      )}
    </Link>
  );
}

const NAV = [
  { to: '/shop', label: 'Shop all' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/track', label: 'Track order' },
];

function Navbar() {
  const { settings } = useSettings();
  const { count, setDrawerOpen } = useCart();
  const { data: categories } = useFetch('/api/categories');
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search]);

  const search = (e) => {
    e.preventDefault();
    navigate(`/shop${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  const linkClass = ({ isActive }) => `text-sm font-medium transition hover:text-brand-600 ${isActive ? 'text-brand-600' : 'text-ink-700'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
      {settings.announcement && <div className="bg-ink-900 px-4 py-2 text-center text-xs font-medium text-white">{settings.announcement}</div>}
      <div className="container-x flex h-16 items-center gap-6">
        <button className="-ml-2 rounded-lg p-2 lg:hidden" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" d={menuOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
          </svg>
        </button>
        <Logo />
        <nav className="hidden items-center gap-6 lg:flex">
          <div className="group relative">
            <NavLink to="/shop" className={linkClass} end>
              Bikes
            </NavLink>
            <div className="invisible absolute left-0 top-full pt-3 opacity-0 transition group-hover:visible group-hover:opacity-100">
              <div className="w-60 rounded-2xl border border-ink-100 bg-white p-2 shadow-xl">
                {(categories || []).map((c) => (
                  <Link key={c.id} to={`/shop?category=${c.slug}`} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-ink-50">
                    {c.name}
                    <span className="text-xs text-ink-400">{c.productCount}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
          {NAV.slice(1).map((n) => (
            <NavLink key={n.to} to={n.to} className={linkClass}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <form onSubmit={search} className="ml-auto hidden max-w-xs flex-1 md:block">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bikes and gear" className="input rounded-full py-2" aria-label="Search" />
        </form>
        <button onClick={() => setDrawerOpen(true)} className="relative ml-auto rounded-full p-2 hover:bg-ink-100 md:ml-0" aria-label="Open cart">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h2l2.4 11.2a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6.2M10 21a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z" />
          </svg>
          {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-bold text-white">{count}</span>}
        </button>
      </div>
      {menuOpen && (
        <div className="border-t border-ink-100 bg-white lg:hidden">
          <div className="container-x space-y-1 py-4">
            <form onSubmit={search} className="mb-3 md:hidden">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bikes and gear" className="input rounded-full" />
            </form>
            {(categories || []).map((c) => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-ink-50">
                {c.name}
              </Link>
            ))}
            <div className="my-2 border-t border-ink-100" />
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="block rounded-xl px-3 py-2 text-sm font-medium hover:bg-ink-50">
                {n.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

function CartDrawer() {
  const { items, subtotal, setQty, remove, drawerOpen, setDrawerOpen } = useCart();
  const { price, shippingFor, settings } = useSettings();
  const location = useLocation();
  const free = Number(settings.shipping?.freeThreshold) || 0;

  useEffect(() => { setDrawerOpen(false); }, [location.pathname, setDrawerOpen]);

  return (
    <div className={`fixed inset-0 z-50 ${drawerOpen ? '' : 'pointer-events-none'}`} aria-hidden={!drawerOpen}>
      <div className={`absolute inset-0 bg-ink-950/40 transition-opacity ${drawerOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setDrawerOpen(false)} />
      <aside className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-ink-100 px-6 py-4">
          <h2 className="text-lg font-bold">Your cart</h2>
          <button onClick={() => setDrawerOpen(false)} className="rounded-full p-2 hover:bg-ink-100" aria-label="Close cart">
            ✕
          </button>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <BikeIcon className="h-14 w-14 text-ink-200" />
            <p className="text-ink-500">Your cart is empty.</p>
            <Link to="/shop" className="btn-primary">
              Start shopping
            </Link>
          </div>
        ) : (
          <>
            {free > 0 && (
              <div className="border-b border-ink-100 px-6 py-3 text-sm">
                {subtotal >= free ? (
                  <span className="font-medium text-emerald-700">You get free shipping!</span>
                ) : (
                  <span className="text-ink-600">
                    Add <b>{price(free - subtotal)}</b> more for free shipping
                  </span>
                )}
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                  <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${Math.min(100, (subtotal / free) * 100)}%` }} />
                </div>
              </div>
            )}
            <ul className="flex-1 divide-y divide-ink-100 overflow-y-auto px-6">
              {items.map((i) => (
                <li key={i.key} className="flex gap-4 py-4">
                  <Link to={`/product/${i.slug}`} className="shrink-0">
                    <Img src={i.image} alt={i.name} className="h-20 w-24 rounded-xl object-cover" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex justify-between gap-2">
                      <Link to={`/product/${i.slug}`} className="truncate text-sm font-semibold hover:text-brand-600">
                        {i.name}
                      </Link>
                      <span className="text-sm font-semibold">{price(i.price * i.qty)}</span>
                    </div>
                    {i.color && <span className="text-xs text-ink-500">{i.color}</span>}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <QtyStepper size="sm" value={i.qty} max={i.stock} min={1} onChange={(q) => setQty(i.key, q)} />
                      <button onClick={() => remove(i.key)} className="text-xs font-medium text-ink-400 hover:text-red-600">
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-ink-100 px-6 py-5">
              <div className="flex justify-between text-sm">
                <span className="text-ink-500">Subtotal</span>
                <span className="font-semibold">{price(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-ink-500">Shipping</span>
                <span className="font-semibold">{shippingFor(subtotal) === 0 ? 'Free' : price(shippingFor(subtotal))}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Link to="/cart" className="btn-outline">
                  View cart
                </Link>
                <Link to="/checkout" className="btn-primary">
                  Checkout
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Footer() {
  const { settings } = useSettings();
  const { data: categories } = useFetch('/api/categories');
  const c = settings.contact || {};
  const social = Object.entries(settings.social || {}).filter(([, url]) => url);
  return (
    <footer className="mt-24 bg-ink-950 text-ink-300">
      <div className="container-x grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-xl font-extrabold text-white">{settings.storeName}</p>
          <p className="mt-3 text-sm leading-relaxed">{settings.footerText}</p>
          {social.length > 0 && (
            <div className="mt-5 flex gap-3">
              {social.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" className="rounded-full border border-ink-700 px-3 py-1 text-xs capitalize hover:border-white hover:text-white">
                  {name}
                </a>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Shop</p>
          <ul className="mt-4 space-y-2 text-sm">
            {(categories || []).map((cat) => (
              <li key={cat.id}>
                <Link to={`/shop?category=${cat.slug}`} className="hover:text-white">
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Help</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link to="/track" className="hover:text-white">Track your order</Link></li>
            <li><Link to="/about" className="hover:text-white">About us</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link to="/cart" className="hover:text-white">Cart</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Visit us</p>
          <ul className="mt-4 space-y-2 text-sm">
            {c.address && <li>{c.address}</li>}
            {c.hours && <li>{c.hours}</li>}
            {c.phone && <li><a href={`tel:${c.phone}`} className="hover:text-white">{c.phone}</a></li>}
            {c.email && <li><a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a></li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-800">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-xs sm:flex-row">
          <span>© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</span>
          <Link to="/admin" className="hover:text-white">Admin</Link>
        </div>
      </div>
    </footer>
  );
}

export default function ShopLayout() {
  const { loaded, error, reload } = useSettings();
  if (!loaded) {
    return error ? (
      <div className="flex h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="font-semibold">Cannot load the store.</p>
        <p className="text-sm text-ink-500">{error.message}</p>
        <button className="btn-primary" onClick={reload}>Try again</button>
      </div>
    ) : (
      <Spinner className="h-screen" />
    );
  }
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
