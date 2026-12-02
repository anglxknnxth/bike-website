import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useCustomer } from '../../context/CustomerContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle } from '../../hooks';
import { ErrorBox, Field, Spinner } from '../../components/ui';

// Only allow redirects inside the site.
const safeNext = (v) => (v && v.startsWith('/') && !v.startsWith('//') ? v : '/account');

export default function CustomerLogin({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { customer, checking, login, register } = useCustomer();
  const { settings } = useSettings();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  useDocumentTitle(isRegister ? 'Create account' : 'Log in', settings.storeName);

  if (checking) return <Spinner />;
  if (customer) return <Navigate to={next} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const otherLink = `${isRegister ? '/login' : '/register'}${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (isRegister && form.password !== form.confirm) {
      setError(new Error('Passwords do not match'));
      return;
    }
    setLoading(true);
    try {
      if (isRegister) await register({ name: form.name, email: form.email, phone: form.phone, password: form.password });
      else await login(form.email, form.password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  };

  return (
    <div className="container-x flex justify-center py-14">
      <form onSubmit={submit} className="card w-full max-w-md p-8">
        <h1 className="text-3xl font-black">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-sm text-ink-500">
          {next === '/checkout'
            ? 'Log in or create an account to place your order.'
            : isRegister
              ? 'Save your delivery details and see all your orders in one place.'
              : 'Log in to check out faster and track your orders.'}
        </p>

        <div className="mt-6 space-y-4">
          <ErrorBox error={error} />
          {isRegister && (
            <Field label="Full name">
              <input className="input" required autoComplete="name" value={form.name} onChange={set('name')} />
            </Field>
          )}
          <Field label="Email">
            <input className="input" type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
          </Field>
          {isRegister && (
            <Field label="Mobile number (optional)">
              <input className="input" type="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={form.phone} onChange={set('phone')} />
            </Field>
          )}
          <Field label="Password" hint={isRegister ? 'At least 8 characters' : undefined}>
            <input
              className="input"
              type="password"
              required
              minLength={isRegister ? 8 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={form.password}
              onChange={set('password')}
            />
          </Field>
          {isRegister && (
            <Field label="Confirm password">
              <input className="input" type="password" required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
            </Field>
          )}
          <button className="btn-primary w-full py-3" disabled={loading}>
            {loading ? 'Please wait...' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-ink-500">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <Link to={otherLink} className="font-semibold text-brand-600 hover:underline">
            {isRegister ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </form>
    </div>
  );
}
