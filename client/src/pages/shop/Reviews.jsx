import { useState } from 'react';
import { Link } from 'react-router-dom';
import { qs } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle, useFetch, useMeta } from '../../hooks';
import { EmptyState, Spinner } from '../../components/ui';
import { RatingSummary, ReviewCard } from '../../components/ReviewList';

export default function Reviews() {
  const { settings } = useSettings();
  const [rating, setRating] = useState(0);
  const { data, loading } = useFetch(`/api/reviews${qs({ rating, limit: 200 })}`);
  useDocumentTitle('Customer reviews', settings.storeName);
  useMeta({ title: `Customer reviews | ${settings.storeName}`, description: 'Reviews from riders who bought their bikes and gear from us.' });

  return (
    <div className="container-x max-w-4xl py-12">
      <p className="eyebrow">Verified purchases only</p>
      <h1 className="heading mt-2 text-5xl sm:text-6xl">What riders say</h1>
      <p className="mt-3 text-ink-600">Every review here comes from a customer who bought the product from us.</p>
      {!data ? (
        <Spinner />
      ) : !data.summary.count ? (
        <EmptyState title="No reviews yet" text="Bought something from us? Share how it rides." action={<Link to="/account?tab=reviews" className="btn-primary">Write a review</Link>} />
      ) : (
        <>
          <div className="card mt-8 p-6">
            <RatingSummary summary={data.summary} rating={rating} onRating={setRating} />
          </div>
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-ink-500">{rating ? `Showing ${rating}-star reviews` : 'Top reviews first'}</p>
            <Link to="/account?tab=reviews" className="btn-outline btn-sm">Write a review</Link>
          </div>
          <div className={loading ? 'opacity-60' : ''}>
            {data.reviews.map((r) => <ReviewCard key={r.id} review={r} showProduct />)}
          </div>
        </>
      )}
    </div>
  );
}
