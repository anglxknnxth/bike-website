import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { api, downloadFile, formatDate } from '../../api';
import { useAuth } from '../../context/authContext';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import { EmptyState, ErrorBox, Spinner } from '../../components/ui';

function CustomerTable() {
  const { data: customers, error, reload } = useFetch('/api/customers');
  const { price } = useSettings();
  const [q, setQ] = useState('');
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!customers) return <Spinner />;
  if (!customers.length) return <EmptyState icon="👥" title="No customers yet" text="Customers appear here once they create an account on the store." />;
  const term = q.trim().toLowerCase();
  const shown = term ? customers.filter((c) => [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term))) : customers;
  return (
    <>
      <input className="input mb-4 max-w-sm" placeholder="Search name, email, phone" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="border-b border-ink-100 bg-ink-50">
            <tr>
              <th className="admin-th">Customer</th>
              <th className="admin-th">Phone</th>
              <th className="admin-th">City</th>
              <th className="admin-th">Orders</th>
              <th className="admin-th text-right">Total spent</th>
              <th className="admin-th">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {shown.map((c) => (
              <tr key={c.id} className="hover:bg-ink-50/60">
                <td className="admin-td">
                  <Link to={`/admin/customers/${c.id}`} className="font-medium text-[#007bff] hover:underline">{c.name}</Link>
                  {c.disabled && <span className="badge bg-danger ml-2">Disabled</span>}
                  <p className="text-xs text-ink-400">{c.email}</p>
                </td>
                <td className="admin-td text-ink-600">{c.phone || '–'}</td>
                <td className="admin-td text-ink-600">{c.address?.city || '–'}</td>
                <td className="admin-td text-ink-600">{c.orderCount}</td>
                <td className="admin-td text-right font-semibold">{price(c.totalSpent)}</td>
                <td className="admin-td text-ink-600">{formatDate(c.createdAt, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Subscribers() {
  const { data: subs, error, reload, setData } = useFetch('/api/newsletter');
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!subs) return <Spinner />;
  if (!subs.length) return <EmptyState icon="✉️" title="No subscribers yet" text="Emails from the newsletter sign-up form show up here." />;
  const remove = async (s) => {
    if (!confirm(`Remove ${s.email}?`)) return;
    try {
      await api.del(`/api/newsletter/${s.id}`);
      setData((list) => list.filter((x) => x.id !== s.id));
    } catch (err) {
      toast.error(err.message);
    }
  };
  const copyAll = async () => {
    await navigator.clipboard.writeText(subs.map((s) => s.email).join('\n'));
    toast.success(`Copied ${subs.length} emails`);
  };
  return (
    <div className="card">
      <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3">
        <p className="text-sm text-ink-500">{subs.length} subscriber(s)</p>
        <button className="btn-outline btn-sm" onClick={copyAll}>Copy all emails</button>
      </div>
      <ul className="divide-y divide-ink-100">
        {subs.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
            <span className="font-medium">{s.email}</span>
            <span className="ml-auto text-ink-400">{formatDate(s.createdAt, false)}</span>
            <button className="text-red-600 hover:underline" onClick={() => remove(s)}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Customers() {
  const { user } = useAuth();
  const manager = ['owner', 'manager'].includes(user?.adminRole);
  const [tab, setTab] = useState('customers');
  const exportCsv = (type) => downloadFile(`/api/reports/export/${type}.csv`).catch((e) => toast.error(e.message));
  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Registered shoppers and newsletter subscribers"
        actions={manager && <button className="btn-outline btn-sm" onClick={() => exportCsv(tab === 'customers' ? 'customers' : 'subscribers')}>Export CSV</button>}
      />
      <div className="mb-4 flex gap-2">
        {[
          ['customers', 'Accounts'],
          ...(manager ? [['subscribers', 'Newsletter']] : []),
        ].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === id ? 'bg-ink-900 text-white' : 'bg-white text-ink-600 hover:bg-ink-100'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'customers' ? <CustomerTable /> : <Subscribers />}
    </>
  );
}
