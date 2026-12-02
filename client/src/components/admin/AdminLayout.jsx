import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { BikeIcon } from '../ui';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: '📊', end: true },
  { to: '/admin/orders', label: 'Orders', icon: '🧾' },
  { to: '/admin/customers', label: 'Customers', icon: '👥' },
  { to: '/admin/products', label: 'Products', icon: '🚲' },
  { to: '/admin/categories', label: 'Categories', icon: '🗂️' },
  { to: '/admin/content', label: 'Site content', icon: '📝' },
  { to: '/admin/media', label: 'Media library', icon: '🖼️' },
  { to: '/admin/account', label: 'Account', icon: '👤' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    document.title = `Admin | ${settings.storeName || 'Bike Shop'}`;
  }, [settings.storeName, location.pathname]);

  const nav = (
    <nav className="space-y-1">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-white/10 text-white' : 'text-ink-300 hover:bg-white/5 hover:text-white'}`}
        >
          <span className="w-5 text-center" aria-hidden="true">{l.icon}</span>
          {l.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[250px_1fr]">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 flex-col bg-ink-950 p-4 transition-transform lg:static lg:flex lg:w-auto lg:translate-x-0 ${open ? 'flex translate-x-0' : 'hidden -translate-x-full lg:flex'}`}>
        <Link to="/admin" className="mb-8 flex items-center gap-2 px-2 pt-2 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500">
            <BikeIcon className="h-6 w-6" />
          </span>
          <span>
            <span className="block font-display text-sm font-extrabold leading-tight">{settings.storeName}</span>
            <span className="block text-xs text-ink-400">Store admin</span>
          </span>
        </Link>
        {nav}
        <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-300 hover:bg-white/5 hover:text-white">
            <span className="w-5 text-center">↗</span> View store
          </a>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink-300 hover:bg-white/5 hover:text-white">
            <span className="w-5 text-center">⎋</span> Log out
          </button>
          <p className="truncate px-3 pt-2 text-xs text-ink-500">{user?.email}</p>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-ink-950/50 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-ink-100 bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-ink-100" aria-label="Menu">☰</button>
          <span className="font-display font-bold">Admin</span>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
