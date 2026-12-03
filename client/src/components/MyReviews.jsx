// Account tab: products the customer bought, each with a review form.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../api';
import { useFetch } from '../hooks';
import { EmptyState, ErrorBox, Img, Spinner } from './ui';
import { StarInput, Stars } from './stars';

function ReviewForm({ item, onSaved, onCancel }) {
  const r = item.review;
  const [rating, setRating] = useState(r?.rating || 0);
  const [title, setTitle] = useState(r?.title || '');
  const [body, setBody] = useState(r?.body || '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return toast.error('Tap the stars to rate the product');
    setBusy(true);
    try {
      await api.post('/api/reviews', { productId: item.productId, rating, title, body });
      toast.success(r ? 'Review updated' : 'Thanks for your review!');
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-3 border-t border-ink-200 pt-4">
      <StarInput value={rating} onChange={setRating} />
      <input className="input" maxLength={100} placeholder="Headline (optional), e.g. Perfect for weekend trails" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Review headline" />
      <textarea className="input min-h-28" required minLength={10} maxLength={2000} placeholder="How does it ride? Sizing, quality, delivery, anything that helps other riders." value={body} onChange={(e) => setBody(e.target.value)} aria-label="Your review" />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : r ? 'Update review' : 'Post review'}</button>
        {onCancel && <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default function MyReviews() {
  const { data, error, reload } = useFetch('/api/reviews/mine');
  const [open, setOpen] = useState(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  if (!data.length) {
    return <EmptyState title="Nothing to review yet" text="Once you buy something, you can rate it here." action={<Link to="/shop" className="btn-primary">Start shopping</Link>} />;
  }
  return (
    <ul className="space-y-3">
      {data.map((item) => {
        const r = item.review;
        const editing = open === item.productId || (!r && open === null && data.find((x) => !x.review)?.productId === item.productId);
        return (
          <li key={item.productId} className="card p-4">
            <div className="flex flex-wrap items-center gap-4">
              <Link to={`/product/${item.slug}`} className="shrink-0">
                <Img src={item.image} alt="" className="h-16 w-16 rounded object-cover" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/product/${item.slug}`} className="font-semibold hover:text-brand-600">{item.name}</Link>
                <p className="text-xs text-ink-500">{[item.variant, `Order ${item.orderNumber}`, formatDate(item.orderedAt, false)].filter(Boolean).join(' · ')}</p>
                {r && (
                  <p className="mt-1 flex items-center gap-2 text-sm">
                    <Stars value={r.rating} /> {r.hidden ? <span className="text-ink-500">Not shown on the store</span> : <span className="text-emerald-700">Posted</span>}
                  </p>
                )}
              </div>
              {!editing && (
                <button className="btn-outline btn-sm" onClick={() => setOpen(item.productId)}>{r ? 'Edit review' : 'Write a review'}</button>
              )}
            </div>
            {r && !editing && <p className="mt-3 line-clamp-2 text-sm text-ink-600">{r.body}</p>}
            {r?.reply && !editing && <p className="mt-2 rounded bg-ink-50 px-3 py-2 text-sm"><b>Store reply:</b> {r.reply.text}</p>}
            {editing && (
              <ReviewForm
                item={item}
                onCancel={r ? () => setOpen('') : null}
                onSaved={() => {
                  setOpen('');
                  reload();
                }}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
