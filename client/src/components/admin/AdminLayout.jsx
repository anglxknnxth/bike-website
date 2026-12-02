// AdminLTE 3 style admin shell: dark fixed sidebar, white top navbar,
// content header with breadcrumb, and a main footer.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { formatDate } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { BikeIcon } from '../ui';

// ---------- icons ----------
const P = {
  dashboard: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z',
  orders: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4',
  customers: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 3.5a4 4 0 010 7.5M22 21a7 7 0 00-4.5-6.5',
  products: 'M5.5 17.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm13 0a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5.5 14l4-7h6l3 7M9.5 7l3 7h-7M8 5h3',
  categories: 'M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z',
  content: 'M4 5h16M4 10h16M4 15h10M4 20h7M17 14l3 3-5 5h-3v-3z',
  media: 'M4 5h16v14H4zM4 15l4-4 5 5 3-3 4 4M15 9.5a1.5 1.5 0 100-.01',
  account: 'M12 12a4.5 4.5 0 100-9 4.5 4.5 0 000 9zm-8 9a8 8 0 0116 0',
  store: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  bars: 'M4 6h16M4 12h16M4 18h16',
  search: 'M11 19a8 8 0 100-16 8 8 0 000 16zm10 2l-4.35-4.35',
  bell: 'M6 10a6 6 0 0112 0c0 6 2.5 7.5 2.5 7.5h-17S6 16 6 10zM10 21a2.2 2.2 0 004 0',
  cart: 'M3 4h2l2.4 11.2a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6.2M10 21a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  close: 'M6 6l12 12M18 6L6 18',
  circle: 'M12 17a5 5 0 100-10 5 5 0 000 10z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
};
export const AdminIcon = ({ name, className = 'h-5 w-5', strokeWidth = 1.8 }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={P[name]} />
  </svg>
);

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
  { header: 'Sales' },
  { to: '/admin/orders', label: 'Orders', icon: 'orders', badge: 'fulfill' },
  { to: '/admin/customers', label: 'Customers', icon: 'customers' },
  { header: 'Catalog' },
  { to: '/admin/products', label: 'Products', icon: 'products', badge: 'stock' },
  { to: '/admin/categories', label: 'Categories', icon: 'categories' },
  { header: 'Website' },
  { to: '/admin/content', label: 'Site content', icon: 'content' },
  { to: '/admin/media', label: 'Media library', icon: 'media' },
  { to: '/admin/account', label: 'Account', icon: 'account' },
];

export function useAdminTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem('admin_theme') === 'dark');
  useEffect(() => {
    localStorage.setItem('admin_theme', dark ? 'dark' : 'light');
  }, [dark]);
  return [dark, setDark];
}

function useClickAway(onAway) {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => ref.current && !ref.current.contains(e.target) && onAway();
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onAway]);
  return ref;
}

const initialsOf = (name = 'Admin') => name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

// ---------- sidebar ----------
function Sidebar({ collapsed, mobileOpen, stats }) {
  const { settings } = useSettings();
  const { user } = useAuth();
  const [hover, setHover] = useState(false);
  const [filter, setFilter] = useState('');
  const wide = !collapsed || hover || mobileOpen;
  const badges = {
    fulfill: (stats?.byStatus?.paid || 0) + (stats?.byStatus?.processing || 0),
    stock: stats?.lowStock?.length || 0,
  };
  const term = filter.trim().toLowerCase();
  const items = term ? NAV.filter((n) => n.label?.toLowerCase().includes(term)) : NAV;

  return (
    <aside
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`lte-sidebar fixed left-0 top-0 z-50 flex h-screen flex-col overflow-hidden transition-all duration-300 ${wide ? 'w-[250px]' : 'w-[4.6rem]'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
    >
      {/* brand link */}
      <Link to="/admin" className="lte-divider flex h-[57px] shrink-0 items-center gap-3 whitespace-nowrap border-b px-3.5 text-white">
        {settings.logo ? (
          <img src={settings.logo} alt="" className="h-[33px] w-[33px] shrink-0 rounded-full bg-white object-contain opacity-90 shadow" />
        ) : (
          <span className="flex h-[33px] w-[33px] shrink-0 items-center justify-center rounded-full bg-[#007bff] opacity-90 shadow">
            <BikeIcon className="h-5 w-5" />
          </span>
        )}
        <span className={`text-xl font-light transition-opacity ${wide ? 'opacity-100' : 'opacity-0'}`}>
          <b className="font-semibold">{(settings.storeName || 'Bike').split(' ')[0]}</b>Admin
        </span>
      </Link>

      <div className="no-scrollbar flex-1 overflow-y-auto px-2">
        {/* user panel */}
        <Link to="/admin/account" className="lte-divider mt-4 flex items-center gap-3 whitespace-nowrap border-b pb-4 pl-2">
          <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#6c757d] text-sm font-semibold text-white shadow">{initialsOf(user?.name)}</span>
          <span className={`text-[#c2c7d0] transition-opacity hover:text-white ${wide ? 'opacity-100' : 'opacity-0'}`}>{user?.name || 'Admin'}</span>
        </Link>

        {/* sidebar search */}
        {wide && (
          <div className="mt-3 flex">
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search menu" aria-label="Search menu" className="min-w-0 flex-1 rounded-l border border-[#56606a] bg-[#3f474e] px-3 py-1.5 text-sm text-white placeholder:text-[#adb5bd] focus:outline-none" />
            <span className="flex items-center rounded-r border border-l-0 border-[#56606a] bg-[#3f474e] px-2.5 text-[#c2c7d0]">
              <AdminIcon name={filter ? 'close' : 'search'} className="h-4 w-4" />
            </span>
          </div>
        )}

        <nav className="mt-2 pb-4">
          <ul className="flex flex-col gap-0.5">
            {items.map((n, i) =>
              n.header ? (
                wide && <li key={i} className="px-4 pb-2 pt-4 text-[0.75rem] uppercase tracking-wide text-[#d0d4db]/70">{n.header}</li>
              ) : (
                <li key={n.to}>
                  <NavLink to={n.to} end={n.end} title={wide ? undefined : n.label} className="lte-link flex items-center gap-2 whitespace-nowrap rounded px-4 py-2 transition">
                    <AdminIcon name={n.icon} className="h-5 w-5 shrink-0" />
                    <span className={`flex-1 transition-opacity ${wide ? 'opacity-100' : 'opacity-0'}`}>{n.label}</span>
                    {wide && n.badge && badges[n.badge] > 0 && (
                      <span className={`badge ${n.badge === 'stock' ? 'bg-warning' : 'bg-info'}`}>{badges[n.badge]}</span>
                    )}
                  </NavLink>
                </li>
              ),
            )}
          </ul>
        </nav>
      </div>
    </aside>
  );
}

// ---------- navbar dropdowns ----------
const navIcon = 'relative flex h-10 items-center px-3 text-[rgba(0,0,0,.5)] hover:text-[rgba(0,0,0,.7)] dark-nav-icon';

function Dropdown({ icon, badge, badgeClass, label, children, onOpen }) {
  const [open, setOpen] = useState(false);
  const ref = useClickAway(() => setOpen(false));
  return (
    <li className="relative" ref={ref}>
      <button
        className={navIcon}
        aria-label={label}
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          onOpen?.();
        }}
      >
        <AdminIcon name={icon} className="h-5 w-5" />
        {badge > 0 && <span className={`badge absolute right-1 top-1 px-1 text-[0.6rem] ${badgeClass}`}>{badge}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-0.5 w-[300px] rounded bg-white py-2 text-ink-900 shadow-[0_0.5rem_1rem_rgba(0,0,0,0.175)] ring-1 ring-black/10" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </li>
  );
}

function OrdersDropdown({ stats }) {
  const recent = stats?.recent || [];
  const pending = (stats?.byStatus?.paid || 0) + (stats?.byStatus?.processing || 0);
  return (
    <Dropdown icon="cart" label="Recent orders" badge={pending} badgeClass="bg-danger">
      <p className="px-4 pb-2 text-center text-sm text-ink-500">{pending} order(s) to fulfill</p>
      <div className="border-t border-ink-200" />
      {recent.slice(0, 3).map((o) => (
        <Link key={o.id} to={`/admin/orders/${o.id}`} className="flex gap-3 border-b border-ink-200 px-4 py-3 hover:bg-ink-50">
          <span className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full bg-[#6c757d] font-semibold text-white">{initialsOf(o.customer.name)}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center justify-between gap-2 text-[1rem] font-semibold">
              <span className="truncate">{o.customer.name}</span>
              <span className={`badge ${o.paymentStatus === 'paid' ? 'bg-success' : 'bg-warning'}`}>{o.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}</span>
            </span>
            <span className="block truncate text-sm">{o.items.map((i) => i.name).join(', ')}</span>
            <span className="flex items-center gap-1 text-sm text-ink-500">
              <AdminIcon name="clock" className="h-3.5 w-3.5" /> {formatDate(o.createdAt)}
            </span>
          </span>
        </Link>
      ))}
      {!recent.length && <p className="px-4 py-6 text-center text-sm text-ink-500">No orders yet</p>}
      <Link to="/admin/orders" className="block px-4 pt-2 text-center text-sm hover:bg-ink-50">See All Orders</Link>
    </Dropdown>
  );
}

function NotificationsDropdown({ stats }) {
  const [seen, setSeen] = useState(() => localStorage.getItem('admin_seen') || '');
  const toFulfill = (stats?.byStatus?.paid || 0) + (stats?.byStatus?.processing || 0);
  const items = [
    ...(toFulfill ? [{ key: 'fulfill', to: '/admin/orders?status=paid', icon: 'orders', text: `${toFulfill} order(s) to fulfill` }] : []),
    ...(stats?.lowStock || []).map((p) => ({ key: `s-${p.id}-${p.stock}`, to: `/admin/products/${p.id}`, icon: 'products', text: p.stock === 0 ? `${p.name} sold out` : `${p.name}: ${p.stock} left` })),
  ];
  const sig = items.map((i) => i.key).join(',');
  const unread = sig && sig !== seen ? items.length : 0;
  return (
    <Dropdown
      icon="bell"
      label="Notifications"
      badge={unread}
      badgeClass="bg-warning"
      onOpen={() => {
        localStorage.setItem('admin_seen', sig);
        setSeen(sig);
      }}
    >
      <p className="px-4 pb-2 text-center text-sm text-ink-500">{items.length} Notifications</p>
      <div className="border-t border-ink-200" />
      {items.map((i) => (
        <Link key={i.key} to={i.to} className="flex items-center gap-2 border-b border-ink-200 px-4 py-2.5 text-sm hover:bg-ink-50">
          <AdminIcon name={i.icon} className="h-4 w-4 shrink-0 text-ink-500" />
          <span className="truncate">{i.text}</span>
        </Link>
      ))}
      {!items.length && <p className="px-4 py-6 text-center text-sm text-ink-500">All caught up</p>}
      <Link to="/admin/products" className="block px-4 pt-2 text-center text-sm hover:bg-ink-50">See All Products</Link>
    </Dropdown>
  );
}

function UserDropdown() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useClickAway(() => setOpen(false));
  return (
    <li className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-10 items-center gap-2 px-3 text-[rgba(0,0,0,.6)] hover:text-[rgba(0,0,0,.8)] dark-nav-icon" aria-expanded={open}>
        <span className="flex h-[25px] w-[25px] items-center justify-center rounded-full bg-[#6c757d] text-[0.65rem] font-semibold text-white">{initialsOf(user?.name)}</span>
        <span className="hidden md:inline">{user?.name || 'Admin'}</span>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-0.5 w-[280px] overflow-hidden rounded bg-white text-ink-900 shadow-[0_0.5rem_1rem_rgba(0,0,0,0.175)] ring-1 ring-black/10">
          <div className="bg-[#007bff] px-4 py-5 text-center text-white">
            <span className="mx-auto flex h-[90px] w-[90px] items-center justify-center rounded-full border-[3px] border-white/20 bg-[#6c757d] text-3xl font-light">{initialsOf(user?.name)}</span>
            <p className="mt-3 text-[1.1rem]">
              {user?.name || 'Admin'} - {settings.storeName}
              <small className="block text-[0.8rem] opacity-80">{user?.username ? `@${user.username}` : user?.email}</small>
            </p>
          </div>
          <div className="flex justify-between bg-ink-50 p-3">
            <Link to="/admin/account" onClick={() => setOpen(false)} className="btn-outline">Profile</Link>
            <button onClick={logout} className="btn-outline">Sign out</button>
          </div>
        </div>
      )}
    </li>
  );
}

// ---------- layout ----------
export default function AdminLayout() {
  const { settings } = useSettings();
  const { data: stats } = useFetch('/api/orders/stats');
  const [dark, setDark] = useAdminTheme();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('admin_sidebar') === 'collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    document.title = `Admin | ${settings.storeName || 'Bike Shop'}`;
  }, [settings.storeName, location.pathname]);

  const toggleSidebar = () => {
    if (window.innerWidth < 1024) return setMobileOpen((o) => !o);
    setCollapsed((c) => {
      localStorage.setItem('admin_sidebar', c ? 'expanded' : 'collapsed');
      return !c;
    });
  };
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());

  return (
    <div className={`admin-ui min-h-screen ${dark ? 'dark' : ''}`}>
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} stats={stats} />
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} />}

      <div className={`flex min-h-screen flex-col transition-all duration-300 ${collapsed ? 'lg:ml-[4.6rem]' : 'lg:ml-[250px]'}`}>
        {/* main header */}
        <nav className="lte-navbar sticky top-0 z-30 flex h-[57px] items-center border-b border-[#dee2e6] bg-white px-2">
          <ul className="flex items-center">
            <li>
              <button onClick={toggleSidebar} className={navIcon} aria-label="Toggle sidebar">
                <AdminIcon name="bars" className="h-5 w-5" />
              </button>
            </li>
            <li className="hidden sm:block">
              <Link to="/admin" className={navIcon}>Home</Link>
            </li>
            <li className="hidden sm:block">
              <a href="/" target="_blank" rel="noreferrer" className={navIcon}>View store</a>
            </li>
          </ul>
          <ul className="ml-auto flex items-center">
            <li className="relative">
              {searchOpen ? (
                <form
                  className="flex items-center"
                  onSubmit={(e) => {
                    e.preventDefault();
                    navigate(`/admin/orders${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
                    setSearchOpen(false);
                  }}
                >
                  <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search orders" className="h-8 w-40 rounded-l border border-ink-300 bg-ink-100 px-2 text-sm focus:outline-none sm:w-56" />
                  <button className="h-8 border border-l-0 border-ink-300 bg-ink-100 px-2 text-ink-600" aria-label="Search"><AdminIcon name="search" className="h-4 w-4" /></button>
                  <button type="button" onClick={() => setSearchOpen(false)} className="h-8 rounded-r border border-l-0 border-ink-300 bg-ink-100 px-2 text-ink-600" aria-label="Close search"><AdminIcon name="close" className="h-4 w-4" /></button>
                </form>
              ) : (
                <button className={navIcon} onClick={() => setSearchOpen(true)} aria-label="Open search"><AdminIcon name="search" className="h-5 w-5" /></button>
              )}
            </li>
            <OrdersDropdown stats={stats} />
            <NotificationsDropdown stats={stats} />
            <li className="hidden sm:block">
              <button className={navIcon} onClick={fullscreen} aria-label="Fullscreen"><AdminIcon name="expand" className="h-5 w-5" /></button>
            </li>
            <li>
              <button className={navIcon} onClick={() => setDark((d) => !d)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
                <AdminIcon name={dark ? 'sun' : 'moon'} className="h-5 w-5" />
              </button>
            </li>
            <UserDropdown />
          </ul>
        </nav>

        <main className="flex-1 px-2 pb-4 sm:px-4">
          <Outlet />
        </main>

        <footer className="lte-navbar border-t border-[#dee2e6] bg-white px-4 py-4 text-ink-600 sm:flex sm:justify-between">
          <span>
            <b>Copyright © {new Date().getFullYear()} <a href="/" className="text-[#007bff] hover:underline">{settings.storeName}</a>.</b> All rights reserved.
          </span>
          <span className="hidden sm:inline"><b>Version</b> 1.0</span>
        </footer>
      </div>
    </div>
  );
}

/** AdminLTE content header: title on the left, breadcrumb on the right. */
export function PageHeader({ title, subtitle, actions }) {
  const crumbs = useMemo(() => [{ to: '/admin', label: 'Home' }, { label: title }], [title]);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[1.8rem] font-normal leading-tight text-ink-900">
          {title}
          {subtitle && <small className="ml-2 text-base font-light text-ink-500">{subtitle}</small>}
        </h1>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <ol className="flex items-center text-[1rem]" aria-label="Breadcrumb">
        {crumbs.map((c, i) => (
          <li key={i} className="flex items-center">
            {i > 0 && <span className="px-2 text-ink-500">/</span>}
            {c.to ? <Link to={c.to} className="text-[#007bff] hover:underline">{c.label}</Link> : <span className="text-ink-500">{c.label}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
