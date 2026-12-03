import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../context/settingsContext';
import { useCart } from '../context/cartContext';
import { useCustomer } from '../context/customerContext';
import { useFetch } from '../hooks';
import { BikeIcon, Img, QtyStepper, Spinner } from './ui';
import NewsletterForm from './newsletter';
import { inPreviewFrame, usePreviewHighlight } from './previewBridge';

// ---------- small icons ----------
const Icon = ({ d, className = 'h-5 w-5' }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICONS = {
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zm10 2l-4.35-4.35',
  user: 'M12 12a4.5 4.5 0 100-9 4.5 4.5 0 000 9zm-8 9a8 8 0 0116 0',
  bag: 'M5 8h14l-1 13H6L5 8zm4 0V6a3 3 0 016 0v2',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
};

function Logo({ light = false }) {
  const { settings } = useSettings();
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2">
      {settings.logo ? (
        <img src={settings.logo} alt={settings.storeName} className="h-9 w-auto" data-edit="logo" />
      ) : (
        <>
          <span className="flex h-9 w-9 items-center justify-center rounded-[3px] bg-brand-500 text-white">
            <BikeIcon className="h-6 w-6" />
          </span>
          <span className={`heading text-2xl ${light ? 'text-white' : ''}`} data-edit="storeName">{settings.storeName || 'Bike Shop'}</span>
        </>
      )}
    </Link>
  );
}

// ---------- promo bar ----------
function PromoBar() {
  const { settings } = useSettings();
  const messages = (settings.announcements || []).filter(Boolean);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('promo_hidden') === '1');
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 4500);
    return () => clearInterval(t);
  }, [messages.length]);
  if ((hidden && !inPreviewFrame()) || !messages.length) return null;
  return (
    <div className="relative bg-ink-950 px-10 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-white">
      <p key={i} className="animate-[fadeIn_.5s_ease]" data-edit="announcements">{messages[i % messages.length]}</p>
      <button
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-white"
        aria-label="Hide announcement"
        onClick={() => {
          sessionStorage.setItem('promo_hidden', '1');
          setHidden(true);
        }}
      >
        <Icon d={ICONS.close} className="h-4 w-4" />
      </button>
    </div>
  );
}

// ---------- mega menu ----------
function MegaMenu({ categories, onNavigate }) {
  const tiles = categories.filter((c) => c.image).slice(0, 3);
  return (
    <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_2.2fr]">
      <div className="grid grid-cols-2 gap-x-8">
        <div>
          <p className="eyebrow text-ink-400">Shop by category</p>
          <ul className="mt-4 space-y-2.5">
            {categories.map((c) => (
              <li key={c.id}>
                <Link to={`/shop?category=${c.slug}`} onClick={onNavigate} className="group flex items-baseline justify-between text-[15px] font-semibold hover:text-brand-600">
                  {c.name}
                  <span className="text-xs font-normal text-ink-400">{c.productCount}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/shop" onClick={onNavigate} className="mt-5 inline-block text-xs font-bold uppercase tracking-[0.15em] underline underline-offset-4 hover:text-brand-600">
            View all
          </Link>
        </div>
        <div>
          <p className="eyebrow text-ink-400">Featured</p>
          <ul className="mt-4 space-y-2.5 text-[15px] font-semibold">
            <li><Link to="/shop?sort=newest" onClick={onNavigate} className="hover:text-brand-600">New arrivals</Link></li>
            <li><Link to="/shop?sale=1" onClick={onNavigate} className="text-brand-600 hover:underline">Sale</Link></li>
            <li><Link to="/shop?inStock=1" onClick={onNavigate} className="hover:text-brand-600">Ready to ship</Link></li>
            <li><Link to="/contact" onClick={onNavigate} className="hover:text-brand-600">Book a service</Link></li>
          </ul>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {tiles.map((c) => (
          <Link key={c.id} to={`/shop?category=${c.slug}`} onClick={onNavigate} className="group relative block overflow-hidden rounded-md bg-ink-100">
            <Img src={c.image} alt={c.name} className="aspect-[4/5] w-full object-cover transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white">
              <p className="heading text-xl">{c.name}</p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.15em] opacity-80 group-hover:opacity-100">Shop now →</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ---------- search overlay ----------
function SearchOverlay({ open, onClose }) {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const inputRef = useRef(null);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white shadow-xl">
        <form
          className="container-x flex items-center gap-4 py-6"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/shop${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
            onClose();
          }}
        >
          <Icon d={ICONS.search} className="h-6 w-6 text-ink-400" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bikes, helmets, lights..." className="min-w-0 flex-1 bg-transparent text-xl font-semibold outline-none placeholder:text-ink-300 sm:text-2xl" aria-label="Search" />
          <button type="button" onClick={onClose} className="p-2 hover:text-brand-600" aria-label="Close search">
            <Icon d={ICONS.close} className="h-6 w-6" />
          </button>
        </form>
      </div>
    </div>
  );
}

// ---------- mobile drawer ----------
function MobileMenu({ open, onClose, categories }) {
  const [panel, setPanel] = useState('main');
  const { customer } = useCustomer();
  useEffect(() => {
    if (!open) setPanel('main');
  }, [open]);
  const row = 'flex w-full items-center justify-between border-b border-ink-100 px-6 py-4 text-sm font-bold uppercase tracking-[0.1em]';
  return (
    <div className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-black/40 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <aside className={`absolute left-0 top-0 flex h-full w-full max-w-sm flex-col overflow-hidden bg-white transition-transform duration-300 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-ink-200 px-6 py-4">
          <Logo />
          <button onClick={onClose} className="p-2" aria-label="Close menu">
            <Icon d={ICONS.close} />
          </button>
        </div>
        <div className="relative flex-1 overflow-y-auto">
          {panel === 'main' ? (
            <nav>
              <button className={row} onClick={() => setPanel('shop')}>
                Shop <Icon d={ICONS.chevron} className="h-4 w-4" />
              </button>
              <Link to="/shop?sale=1" className={`${row} text-brand-600`}>Sale</Link>
              <Link to="/about" className={row}>About</Link>
              <Link to="/contact" className={row}>Contact</Link>
              <Link to="/track" className={row}>Track order</Link>
              <Link to={customer ? '/account' : '/login'} className={row}>{customer ? 'My account' : 'Log in / Register'}</Link>
            </nav>
          ) : (
            <nav>
              <button className={`${row} justify-start gap-2 text-ink-500`} onClick={() => setPanel('main')}>
                <Icon d={ICONS.back} className="h-4 w-4" /> Back
              </button>
              <Link to="/shop" className={row}>View all</Link>
              {categories.map((c) => (
                <Link key={c.id} to={`/shop?category=${c.slug}`} className={`${row} font-semibold normal-case tracking-normal`}>
                  {c.name}
                  <span className="text-xs font-normal text-ink-400">{c.productCount}</span>
                </Link>
              ))}
            </nav>
          )}
        </div>
      </aside>
    </div>
  );
}

// ---------- header ----------
function Navbar() {
  const { count, setDrawerOpen } = useCart();
  const { customer } = useCustomer();
  const { data } = useFetch('/api/categories');
  const categories = data || [];
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const closeTimer = useRef(null);

  useEffect(() => {
    setMegaOpen(false);
    setMenuOpen(false);
  }, [location.pathname, location.search]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const openMega = () => {
    clearTimeout(closeTimer.current);
    setMegaOpen(true);
  };
  const closeMega = () => {
    closeTimer.current = setTimeout(() => setMegaOpen(false), 120);
  };
  const linkClass = ({ isActive }) => `nav-link ${isActive ? 'text-brand-600' : ''}`;

  return (
    <>
      <PromoBar />
      <header className={`sticky top-0 z-40 border-b border-ink-200 bg-white transition-shadow ${scrolled ? 'shadow-[0_4px_20px_rgba(0,0,0,.06)]' : ''}`} onMouseLeave={closeMega}>
        <div className="container-x flex h-[72px] items-center gap-8">
          <button className="-ml-2 p-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Icon d={ICONS.menu} className="h-6 w-6" />
          </button>
          <Logo />
          <nav className="hidden h-full items-center gap-8 lg:flex">
            <button onMouseEnter={openMega} onClick={() => setMegaOpen((v) => !v)} className={`nav-link flex h-full items-center border-b-2 ${megaOpen ? 'border-ink-950' : 'border-transparent'}`} aria-expanded={megaOpen}>
              Shop
            </button>
            <NavLink to="/shop?sale=1" className="nav-link text-brand-600" onMouseEnter={closeMega}>Sale</NavLink>
            <NavLink to="/about" className={linkClass} onMouseEnter={closeMega}>About</NavLink>
            <NavLink to="/contact" className={linkClass} onMouseEnter={closeMega}>Contact</NavLink>
            <NavLink to="/track" className={linkClass} onMouseEnter={closeMega}>Track order</NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <button onClick={() => setSearchOpen(true)} className="p-2 hover:text-brand-600" aria-label="Search">
              <Icon d={ICONS.search} />
            </button>
            <Link to={customer ? '/account' : '/login'} className="flex items-center gap-2 p-2 hover:text-brand-600" aria-label={customer ? 'My account' : 'Log in'}>
              <Icon d={ICONS.user} />
              <span className="hidden text-[12px] font-bold uppercase tracking-[0.1em] xl:inline">{customer ? customer.name.split(' ')[0] : 'Log in'}</span>
            </Link>
            <button onClick={() => setDrawerOpen(true)} className="flex items-center gap-2 p-2 hover:text-brand-600" aria-label="Open cart">
              <Icon d={ICONS.bag} />
              <span className="text-[12px] font-bold uppercase tracking-[0.1em]">
                <span className="hidden sm:inline">Bag </span>({count})
              </span>
            </button>
          </div>
        </div>
        <div className={`absolute inset-x-0 top-full hidden border-b border-ink-200 bg-white shadow-xl transition lg:block ${megaOpen ? 'visible opacity-100' : 'invisible opacity-0'}`} onMouseEnter={openMega}>
          <MegaMenu categories={categories} onNavigate={() => setMegaOpen(false)} />
        </div>
      </header>
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} categories={categories} />
    </>
  );
}

// ---------- cart drawer ----------
function CartDrawer() {
  const { items, subtotal, setQty, remove, drawerOpen, setDrawerOpen } = useCart();
  const { customer } = useCustomer();
  const { price, freeShipping } = useSettings();
  const location = useLocation();
  const free = Number(freeShipping.threshold) || 0;
  const perk = freeShipping.maxSubsidy ? `up to ${price(freeShipping.maxSubsidy)} off shipping` : 'free shipping';

  useEffect(() => { setDrawerOpen(false); }, [location.pathname, setDrawerOpen]);

  return (
    <div className={`fixed inset-0 z-50 ${drawerOpen ? '' : 'pointer-events-none'}`} aria-hidden={!drawerOpen}>
      <div className={`absolute inset-0 bg-black/40 transition-opacity ${drawerOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setDrawerOpen(false)} />
      <aside className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-ink-200 px-6 py-5">
          <h2 className="heading text-2xl">Your bag ({items.reduce((s, i) => s + i.qty, 0)})</h2>
          <button onClick={() => setDrawerOpen(false)} className="p-2 hover:text-brand-600" aria-label="Close cart">
            <Icon d={ICONS.close} />
          </button>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <BikeIcon className="h-14 w-14 text-ink-200" />
            <p className="text-ink-500">Your bag is empty.</p>
            <Link to="/shop" className="btn-primary">Start shopping</Link>
          </div>
        ) : (
          <>
            {free > 0 && (
              <div className="border-b border-ink-200 px-6 py-3 text-sm">
                {subtotal >= free ? (
                  <span className="font-semibold text-emerald-700">You get {perk}!</span>
                ) : (
                  <span className="text-ink-600">
                    Add <b>{price(free - subtotal)}</b> more to get {perk}
                  </span>
                )}
                <div className="mt-2 h-1 overflow-hidden bg-ink-100">
                  <div className="h-full bg-brand-500 transition-all" style={{ width: `${Math.min(100, (subtotal / free) * 100)}%` }} />
                </div>
              </div>
            )}
            <ul className="flex-1 divide-y divide-ink-100 overflow-y-auto px-6">
              {items.map((i) => (
                <li key={i.key} className="flex gap-4 py-5">
                  <Link to={`/product/${i.slug}`} className="shrink-0">
                    <Img src={i.image} alt={i.name} className="h-24 w-24 rounded-[3px] object-cover" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex justify-between gap-2">
                      <Link to={`/product/${i.slug}`} className="text-sm font-bold leading-snug hover:text-brand-600">{i.name}</Link>
                      <span className="text-sm font-bold">{price(i.price * i.qty)}</span>
                    </div>
                    {(i.color || i.size) && <span className="text-xs text-ink-500">{[i.color, i.size].filter(Boolean).join(' / ')}</span>}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <QtyStepper size="sm" value={i.qty} max={i.stock} min={1} onChange={(q) => setQty(i.key, q)} />
                      <button onClick={() => remove(i.key)} className="text-xs font-semibold uppercase tracking-wide text-ink-400 underline-offset-4 hover:text-red-600 hover:underline">
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-ink-200 px-6 py-5">
              <div className="flex justify-between text-sm">
                <span className="text-ink-500">Subtotal</span>
                <span className="font-bold">{price(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-ink-500">Shipping</span>
                <span className="text-ink-500">Calculated at checkout</span>
              </div>
              <Link to={customer ? '/checkout' : '/login?next=%2Fcheckout'} className="btn-primary w-full py-4">
                {customer ? 'Checkout' : 'Log in to check out'}
              </Link>
              <Link to="/cart" className="btn-outline w-full">View bag</Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

// ---------- footer ----------
const PAYMENTS = ['VISA', 'Mastercard', 'AMEX', 'GCash', 'Stripe'];

function Footer() {
  const { settings } = useSettings();
  const { data: categories } = useFetch('/api/categories');
  const { data: pages } = useFetch('/api/pages');
  const c = settings.contact || {};
  const social = Object.entries(settings.social || {}).filter(([, url]) => url);
  const nl = settings.home?.newsletter || {};
  const head = 'text-xs font-bold uppercase tracking-[0.18em] text-white';
  return (
    <footer className="mt-24 bg-ink-950 text-ink-400">
      <div className="border-b border-ink-800">
        <div className="container-x flex flex-col items-start justify-between gap-6 py-12 lg:flex-row lg:items-center">
          <div>
            <p className="heading text-3xl text-white sm:text-4xl" data-edit="home.newsletter.title">{nl.title || 'Join the crew'}</p>
            {nl.text && <p className="mt-2 max-w-lg text-sm" data-edit="home.newsletter.text">{nl.text}</p>}
          </div>
          <NewsletterForm dark />
        </div>
      </div>
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed" data-edit="footerText">{settings.footerText}</p>
          {social.length > 0 && (
            <div className="mt-6 flex gap-2">
              {social.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" data-edit={`social.${name}`} className="rounded-[3px] border border-ink-700 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider hover:border-white hover:text-white">
                  {name}
                </a>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className={head}>Shop</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {(categories || []).map((cat) => (
              <li key={cat.id}><Link to={`/shop?category=${cat.slug}`} className="hover:text-white">{cat.name}</Link></li>
            ))}
            <li><Link to="/shop?sale=1" className="text-brand-400 hover:text-white">Sale</Link></li>
          </ul>
        </div>
        <div>
          <p className={head}>Help</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            <li><Link to="/account" className="hover:text-white">My account</Link></li>
            <li><Link to="/track" className="hover:text-white">Track your order</Link></li>
            <li><Link to="/reviews" className="hover:text-white">Customer reviews</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact us</Link></li>
            <li><Link to="/about" className="hover:text-white">About us</Link></li>
            {(pages || []).filter((p) => p.showInFooter).map((p) => (
              <li key={p.id}><Link to={`/page/${p.slug}`} className="hover:text-white">{p.title}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className={head}>Visit the shop</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {c.address && <li data-edit="contact.address">{c.address}</li>}
            {c.hours && <li data-edit="contact.hours">{c.hours}</li>}
            {c.phone && <li data-edit="contact.phone"><a href={`tel:${c.phone}`} className="hover:text-white">{c.phone}</a></li>}
            {c.email && <li data-edit="contact.email"><a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a></li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-800">
        <div className="container-x flex flex-col items-center justify-between gap-4 py-6 text-xs sm:flex-row">
          <span>© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {PAYMENTS.map((p) => (
              <span key={p} className="rounded-[3px] bg-white px-2 py-1 text-[10px] font-black tracking-wide text-ink-900">{p}</span>
            ))}
          </div>
          <Link to="/admin" className="hover:text-white">Admin</Link>
        </div>
      </div>
    </footer>
  );
}

export default function ShopLayout() {
  const { loaded, error, reload } = useSettings();
  usePreviewHighlight();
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
