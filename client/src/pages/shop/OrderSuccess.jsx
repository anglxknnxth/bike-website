import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle } from '../../hooks';
import { EmptyState, Spinner } from '../../components/ui';
import OrderSummary from '../../components/OrderSummary';

export default function OrderSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  const { clear } = useCart();
  const { settings } = useSettings();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const cleared = useRef(false);
  const clearRef = useRef(clear);
  clearRef.current = clear;
  useDocumentTitle('Thank you', settings.storeName);

  useEffect(() => {
    if (!sessionId) return;
    let tries = 0;
    let timer;
    const check = async () => {
      try {
        const o = await api.get(`/api/checkout/session/${encodeURIComponent(sessionId)}`);
        setOrder(o);
        if (!cleared.current) {
          clearRef.current();
          cleared.current = true;
        }
        // Some payment methods confirm a few seconds later, so check again a few times.
        if (o.paymentStatus !== 'paid' && tries++ < 5) timer = setTimeout(check, 2500);
      } catch (err) {
        setError(err);
      }
    };
    check();
    return () => clearTimeout(timer);
  }, [sessionId]);

  if (!sessionId || error) {
    return (
      <div className="container-x py-16">
        <EmptyState icon="🤔" title="We could not find that payment" text={error?.message || 'The link is missing a payment reference.'} action={<Link to="/track" className="btn-primary">Track an order</Link>} />
      </div>
    );
  }
  if (!order) return <Spinner />;

  const paid = order.paymentStatus === 'paid';
  return (
    <div className="container-x max-w-3xl py-14">
      <div className="text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl ${paid ? 'bg-emerald-100' : 'bg-amber-100'}`}>{paid ? '✓' : '…'}</div>
        <h1 className="mt-5 text-4xl font-black">{paid ? 'Salamat! Order confirmed.' : 'Confirming your payment'}</h1>
        <p className="mt-3 text-ink-500">
          {paid
            ? `We sent a receipt to ${order.customer.email}. We will message you once your order ships.`
            : 'This usually takes a few seconds. You can safely keep this page open.'}
        </p>
        <p className="mt-4 inline-block rounded-full bg-ink-100 px-4 py-1.5 text-sm">
          Order number: <b className="font-mono">{order.orderNumber}</b>
        </p>
      </div>
      <OrderSummary order={order} className="mt-10" />
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/shop" className="btn-dark">Continue shopping</Link>
        <Link to={`/track?order=${order.orderNumber}`} className="btn-outline">Track order</Link>
      </div>
    </div>
  );
}
