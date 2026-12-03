import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle, useFetch } from '../../hooks';
import { ErrorBox, Spinner } from '../../components/ui';
import OrderSummary from '../../components/orderSummary';

export default function AccountOrder() {
  const { orderNumber } = useParams();
  const { settings } = useSettings();
  const { data: order, error, reload } = useFetch(`/api/account/orders/${encodeURIComponent(orderNumber)}`);
  useDocumentTitle(`Order ${orderNumber}`, settings.storeName);

  return (
    <div className="container-x max-w-3xl py-12">
      <Link to="/account" className="text-sm font-semibold uppercase tracking-wide text-ink-500 hover:text-ink-900">
        ← My orders
      </Link>
      <h1 className="heading mt-3 text-3xl">Order details</h1>
      <div className="mt-6">{error ? <ErrorBox error={error} onRetry={reload} /> : order ? <OrderSummary order={order} /> : <Spinner />}</div>
    </div>
  );
}
