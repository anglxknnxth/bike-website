import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate, qs } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import ReviewActions from '../../components/admin/reviewActions';
import { Stars } from '../../components/stars';
import { EmptyState, ErrorBox, Img, Spinner } from '../../components/ui';

const FILTERS = [['', 'All'], ['new', 'New'], ['visible', 'Visible'], ['pinned', 'Pinned'], ['hidden', 'Hidden']];

export default function AdminReviews() {
  const [status, setStatus] = useState('');
  const [rating, setRating] = useState('');
  const [q, setQ] = useState('');
  const { data: reviews, error, reload, setData, loading } = useFetch(`/api/reviews/admin/all${qs({ status, rating, q })}`);
  const { data: stats, reload: reloadStats } = useFetch('/api/reviews/admin/stats');

  const update = (next) => {
    setData((list) => list.map((r) => (r.id === next.id ? { ...r, ...next } : r)));
    reloadStats();
  };
  const remove = async (r) => {
    if (!confirm(`Delete this ${r.rating}-star review from ${r.customerName}? This cannot be undone. Hiding it keeps it on file instead.`)) return;
    try {
      await api.del(`/api/reviews/${r.id}`);
      toast.success('Review deleted');
      reload();
      reloadStats();
    } catch (err) {
      toast.error(err.message);
    }
  };
  // Opening the page marks the list as read so the sidebar badge clears.
  useEffect(() => {
    if (stats?.unseen) api.post('/api/reviews/admin/seen').catch(() => {});
  }, [stats?.unseen]);

  return (
    <>
      <PageHeader title="Reviews" subtitle="From customers who bought the product" actions={<a href="/reviews" target="_blank" rel="noreferrer" className="btn-outline btn-sm">View on store ↗</a>} />
      {stats && (
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ['bg-warning', stats.count ? `${stats.average.toFixed(1)} ★` : '–', 'Average rating'],
            ['bg-info', stats.count, 'Visible reviews'],
            ['bg-primary', stats.pinned, 'Pinned (shown on home page)'],
            ['bg-secondary', stats.hidden, 'Hidden'],
          ].map(([c, v, l]) => (
            <div key={l} className={`rounded p-3 shadow-[0_0_1px_rgba(0,0,0,.125),0_1px_3px_rgba(0,0,0,.2)] ${c}`}>
              <p className="text-[1.7rem] font-bold leading-tight">{v}</p>
              <p>{l}</p>
            </div>
          ))}
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded border border-ink-300 bg-white">
          {FILTERS.map(([id, label]) => (
            <button key={id} onClick={() => setStatus(id)} className={`border-r border-ink-300 px-3 py-1.5 text-sm last:border-0 ${status === id ? 'bg-[#007bff] text-white' : 'hover:bg-ink-100'}`} aria-pressed={status === id}>{label}</button>
          ))}
        </div>
        <select className="input w-auto" value={rating} onChange={(e) => setRating(e.target.value)} aria-label="Stars">
          <option value="">Any rating</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}
        </select>
        <input className="input max-w-xs" placeholder="Search product, customer, text" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !reviews ? (
        <Spinner />
      ) : !reviews.length ? (
        <EmptyState icon="⭐" title="No reviews here" text={status || rating || q ? 'Nothing matches your filters.' : 'Customers can review products they bought from My account > Reviews.'} />
      ) : (
        <div className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
          {reviews.map((r) => (
            <div key={r.id} className={`card p-4 ${r.hidden ? 'opacity-60' : ''} ${!r.seen ? 'border-l-4 border-[#ffc107]' : ''}`}>
              <div className="flex flex-wrap items-start gap-4">
                <Img src={r.productImage} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars value={r.rating} />
                    {r.title && <b>{r.title}</b>}
                    {r.pinned && <span className="badge bg-primary">Pinned</span>}
                    {r.hidden && <span className="badge bg-secondary">Hidden</span>}
                    {!r.seen && <span className="badge bg-warning">New</span>}
                  </div>
                  <p className="mt-0.5 text-sm text-ink-500">
                    <Link to={`/admin/customers/${r.customerId}`} className="text-[#007bff] hover:underline">{r.customerName}</Link> (shown as {r.name}) ·{' '}
                    <a href={`/product/${r.productSlug}`} target="_blank" rel="noreferrer" className="hover:underline">{r.productName}</a>
                    {r.variant && ` · ${r.variant}`} · <Link to={`/admin/orders/${r.orderId}`} className="font-mono text-[#007bff] hover:underline">{r.orderNumber}</Link> · {formatDate(r.createdAt)}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-ink-800">{r.body}</p>
                  {r.reply && <p className="mt-2 rounded border-l-4 border-[#007bff] bg-ink-50 px-3 py-2 text-sm"><b>Your reply:</b> {r.reply.text}</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <ReviewActions review={r} onChange={update} />
                  <button className="text-sm text-[#dc3545] hover:underline" onClick={() => remove(r)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
