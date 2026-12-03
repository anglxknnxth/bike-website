import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useAuth } from '../../context/authContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import { ErrorBox, Field, Modal, Spinner } from '../../components/ui';

const ROLES = [
  ['owner', 'Owner', 'Everything, including staff accounts, backups and the activity log'],
  ['manager', 'Manager', 'Everything except staff accounts, backups and the activity log'],
  ['staff', 'Staff', 'Orders (status, shipping, notes) and customer lookup only'],
];
const ROLE_BADGE = { owner: 'bg-danger', manager: 'bg-primary', staff: 'bg-info' };

function UserForm({ initial, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [f, setF] = useState({ username: initial?.username || '', name: initial?.name || '', email: initial?.email || '', adminRole: initial?.adminRole || 'staff', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isNew) await api.post('/api/users', f);
      else await api.patch(`/api/users/${initial.id}`, { name: f.name, email: f.email, adminRole: f.adminRole, ...(f.password ? { password: f.password } : {}) });
      toast.success(isNew ? 'Staff account created' : 'Account updated');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Username" hint={isNew ? 'Used to log in' : 'Cannot be changed'}>
          <input className="input" required disabled={!isNew} value={f.username} onChange={set('username')} autoCapitalize="none" />
        </Field>
        <Field label="Full name"><input className="input" required value={f.name} onChange={set('name')} /></Field>
        <Field label="Email (optional)"><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label={isNew ? 'Password' : 'New password'} hint={isNew ? 'At least 8 characters' : 'Leave empty to keep the current password'}>
          <input className="input" type="password" required={isNew} minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} />
        </Field>
      </div>
      <fieldset>
        <legend className="label">Role</legend>
        <div className="space-y-2">
          {ROLES.map(([id, label, text]) => (
            <label key={id} className={`flex cursor-pointer gap-3 rounded border p-3 ${f.adminRole === id ? 'border-[#007bff] bg-brand-50' : 'border-ink-300'}`}>
              <input type="radio" name="role" value={id} checked={f.adminRole === id} onChange={set('adminRole')} />
              <span><b>{label}</b><span className="block text-sm text-ink-600">{text}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function Users() {
  const { user: me } = useAuth();
  const { data: users, error, reload } = useFetch('/api/users');
  const [editing, setEditing] = useState(null);

  const toggle = async (u) => {
    if (!u.disabled && !confirm(`Disable ${u.username}? They will be logged out right away.`)) return;
    try {
      await api.patch(`/api/users/${u.id}`, { disabled: !u.disabled });
      toast.success(u.disabled ? 'Account enabled' : 'Account disabled');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const remove = async (u) => {
    if (!confirm(`Delete ${u.username} permanently?`)) return;
    try {
      await api.del(`/api/users/${u.id}`);
      toast.success('Account deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Staff accounts" subtitle="Who can log in to this admin" actions={<button className="btn-primary btn-sm" onClick={() => setEditing({})}>+ Add staff</button>} />
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !users ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr>
                <th className="admin-th">User</th>
                <th className="admin-th">Role</th>
                <th className="admin-th">Last login</th>
                <th className="admin-th">Status</th>
                <th className="admin-th" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-ink-200">
                  <td className="admin-td">
                    <b>{u.name}</b> {u.id === me?.id && <span className="text-sm text-ink-500">(you)</span>}
                    <p className="text-sm text-ink-500">@{u.username}{u.email ? ` · ${u.email}` : ''}</p>
                  </td>
                  <td className="admin-td"><span className={`badge capitalize ${ROLE_BADGE[u.adminRole]}`}>{u.adminRole}</span></td>
                  <td className="admin-td text-ink-600">{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</td>
                  <td className="admin-td">{u.disabled ? <span className="badge bg-secondary">Disabled</span> : <span className="badge bg-success">Active</span>}</td>
                  <td className="admin-td whitespace-nowrap text-right">
                    <button className="btn-outline btn-sm mr-1" onClick={() => setEditing(u)}>Edit</button>
                    {u.id !== me?.id && (
                      <>
                        <button className="btn-outline btn-sm mr-1" onClick={() => toggle(u)}>{u.disabled ? 'Enable' : 'Disable'}</button>
                        <button className="btn-danger btn-sm" onClick={() => remove(u)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="card mt-4 p-5 text-sm text-ink-600">
        <b className="text-ink-900">Roles</b>
        <ul className="mt-2 space-y-1">
          {ROLES.map(([id, label, text]) => (
            <li key={id}><span className={`badge mr-2 ${ROLE_BADGE[id]}`}>{label}</span>{text}</li>
          ))}
        </ul>
      </div>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.username}` : 'Add staff account'}>
        {editing && <UserForm initial={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      </Modal>
    </>
  );
}
