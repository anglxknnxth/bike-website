// Shared review UI for the product page and the /reviews page.
import { Link } from 'react-router-dom';
import { formatDate } from '../api';
import { useSettings } from '../context/settingsContext';
import { Img } from './ui';
import { Stars } from './stars';

export function RatingSummary({ summary, rating, onRating }) {
  if (!summary?.count) return null;
  return (
    <div className="grid gap-6 sm:grid-cols-[200px_1fr] sm:items-center">
      <div className="text-center sm:text-left">
        <p className="heading text-6xl">{summary.average.toFixed(1)}</p>
        <Stars value={summary.average} size="h-5 w-5" className="mt-1" />
        <p className="mt-1 text-sm text-ink-500">{summary.count} review{summary.count === 1 ? '' : 's'}</p>
      </div>
      <ul className="space-y-1.5">
        {summary.counts.map(({ star, count }) => (
          <li key={star}>
            <button
              type="button"
              onClick={() => onRating?.(rating === star ? 0 : star)}
              disabled={!onRating || !count}
              className={`flex w-full items-center gap-3 text-sm ${rating === star ? 'font-bold' : ''} disabled:cursor-default`}
              aria-pressed={rating === star}
            >
              <span className="w-10 shrink-0 text-left">{star} ★</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(count / summary.count) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right text-ink-500">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReviewCard({ review, showProduct = false }) {
  const { settings } = useSettings();
  return (
    <article className="border-b border-ink-200 py-6 last:border-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={review.rating} />
        {review.title && <h3 className="font-bold">{review.title}</h3>}
        {review.pinned && <span className="badge bg-ink-950 text-white">Top review</span>}
      </div>
      <p className="mt-1 text-xs text-ink-500">
        <b className="text-ink-700">{review.name}</b> · <span className="text-emerald-700">✓ Verified purchase</span> · {formatDate(review.createdAt, false)}
        {review.variant && <> · {review.variant}</>}
      </p>
      {showProduct && (
        <Link to={`/product/${review.productSlug}`} className="mt-3 flex w-fit items-center gap-2 rounded-md bg-ink-50 p-1.5 pr-3 text-sm font-semibold hover:bg-ink-100">
          <Img src={review.productImage} alt="" className="h-10 w-10 rounded object-cover" />
          {review.productName}
        </Link>
      )}
      <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-700">{review.body}</p>
      {review.reply && (
        <div className="mt-3 rounded-md border-l-4 border-brand-500 bg-ink-50 px-4 py-3 text-sm">
          <p className="font-semibold">Reply from {settings.storeName}</p>
          <p className="mt-1 whitespace-pre-line text-ink-700">{review.reply.text}</p>
        </div>
      )}
    </article>
  );
}
