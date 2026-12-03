import { Link, useSearchParams } from 'react-router-dom';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle } from '../../hooks';

export default function OrderCancel() {
  const [params] = useSearchParams();
  const { settings } = useSettings();
  useDocumentTitle('Payment cancelled', settings.storeName);
  return (
    <div className="container-x max-w-xl py-20 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-3xl">!</div>
      <h1 className="heading mt-5 text-5xl sm:text-6xl">Payment not completed</h1>
      <p className="mt-3 text-ink-500">
        No worries, you were not charged. Your cart is still saved, so you can try again whenever you are ready.
        {params.get('order') && (
          <>
            {' '}Reference: <span className="font-mono font-semibold text-ink-900">{params.get('order')}</span>
          </>
        )}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/checkout" className="btn-primary">Try again</Link>
        <Link to="/cart" className="btn-outline">Back to cart</Link>
      </div>
    </div>
  );
}
