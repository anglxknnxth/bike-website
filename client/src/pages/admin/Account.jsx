import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/admin/AdminLayout';
import { Field } from '../../components/ui';

export default function Account() {
  const { user, refresh } = useAuth();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.next !== form.confirm) return toast.error('New passwords do not match');
    setBusy(true);
    try {
      await api.put('/api/auth/password', { current: form.current, next: form.next });
      toast.success('Password changed');
      await refresh().catch(() => {});
      setForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Account" subtitle={user?.username || user?.email} />
      <form onSubmit={submit} className="card max-w-md space-y-4 p-6">
        <h2 className="font-bold">Change password</h2>
        <Field label="Current password">
          <input className="input" type="password" required autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
        </Field>
        <Field label="New password" hint="At least 4 characters">
          <input className="input" type="password" required minLength={4} autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
        </Field>
        <Field label="Confirm new password">
          <input className="input" type="password" required autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        </Field>
        <button className="btn-dark" disabled={busy}>{busy ? 'Saving...' : 'Change password'}</button>
      </form>
    </>
  );
}
