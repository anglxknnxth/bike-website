import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/authContext';
import { useSettings } from '../../context/settingsContext';
import { ErrorBox } from '../../components/ui';
import { AdminIcon, useAdminTheme } from '../../components/admin/adminLayout';

// AdminLTE "login-page" layout: logo text above a centered login box.
export default function Login() {
  const { user, login } = useAuth();
  const { settings } = useSettings();
  const [dark] = useAdminTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={location.state?.from || '/admin'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(form.username, form.password);
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  };

  const group = 'flex';
  const addon = 'flex items-center rounded-r border border-l-0 border-ink-300 bg-transparent px-3 text-ink-500';
  const first = (settings.storeName || 'Bike').split(' ')[0];

  return (
    <div className={`admin-ui ${dark ? 'dark' : ''}`}>
      <div className="flex min-h-screen flex-col items-center justify-center p-4" style={{ background: dark ? '#454d55' : '#e9ecef' }}>
        <div className="w-full max-w-[360px]">
          <div className="mb-6 text-center text-[2.1rem] font-light text-ink-600">
            <a href="/" className="hover:text-ink-900">
              <b className="font-bold">{first}</b>Admin
            </a>
          </div>
          <div className="card">
            <div className="p-5">
              <p className="mb-4 text-center text-ink-700">Sign in to start your session</p>
              <form onSubmit={submit} className="space-y-4">
                <ErrorBox error={error} />
                <div className={group}>
                  <input className="input rounded-r-none" autoComplete="username" autoCapitalize="none" placeholder="Username" aria-label="Username" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                  <span className={addon}><AdminIcon name="account" className="h-4 w-4" /></span>
                </div>
                <div className={group}>
                  <input className="input rounded-r-none" type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <span className={addon}>
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z" /></svg>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <a href="/" className="text-[#007bff] hover:underline">← Back to store</a>
                  <button className="btn-primary px-6" disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
