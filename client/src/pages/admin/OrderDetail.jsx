import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import OrderSummary from '../../components/OrderSummary';
import { ErrorBox, Field, Spinner, StatusBadge, statusLabel } from '../../components/ui';

const STATUSES = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

export default function OrderDetail() {
  const { id } = useParams();
  const { data: order, error, reload, setData } = useFetch(`/api/orders/${id}`);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (order) setStatus(order.status);
  }, [order]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!order) return <Spinner />;

  const update = async (e) => {
    e.preventDefault();
    if (status === 'cancelled' && order.paymentStatus === 'paid' && !confirm('This order is paid. Cancelling puts the items back in stock but does NOT refund the customer. Refund in the Stripe dashboard if needed. Continue?')) return;
    setBusy(true);
    try {
      setData(await api.patch(`/api/orders/${id}`, { status, note }));
      setNote('');
      toast.success('Order updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sync = async () => {
    setBusy(true);
    try {
      const o = await api.post(`/api/orders/${id}/sync-payment`);
      setData(o);
      toast.success(o.paymentStatus === 'paid' ? 'Payment confirmed' : `Stripe says: not paid yet`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        subtitle={`Placed ${formatDate(order.createdAt)}`}
        actions={
          <>
            <Link to="/admin/orders" className="btn-outline">← All orders</Link>
            <button className="btn-outline" onClick={() => window.print()}>Print</button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <OrderSummary order={order} linkItems={false} />
          {order.notes && (
            <div className="card p-5">
              <p className="text-sm font-semibold">Customer notes</p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-600">{order.notes}</p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <form onSubmit={update} className="card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Status</h2>
              <StatusBadge status={order.status} />
            </div>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{statusLabel(s)}</option>
              ))}
            </select>
            <Field label="Note (optional)" hint="Saved to the order history, e.g. courier tracking number">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <button className="btn-dark w-full" disabled={busy || (status === order.status && !note)}>Update order</button>
          </form>

          <div className="card space-y-1 p-5 text-sm">
            <h2 className="font-bold">Customer</h2>
            <p className="text-ink-600">{order.customerId ? 'Registered customer account' : 'Guest checkout (before accounts were required)'}</p>
          </div>

          <div className="card space-y-3 p-5 text-sm">
            <h2 className="font-bold">Payment</h2>
            <div className="flex justify-between">
              <span className="text-ink-500">Status</span>
              <span className={`font-semibold ${order.paymentStatus === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>{order.paymentStatus === 'paid' ? 'Paid' : 'Not paid'}</span>
            </div>
            {order.paidAt && (
              <div className="flex justify-between">
                <span className="text-ink-500">Paid at</span>
                <span>{formatDate(order.paidAt)}</span>
              </div>
            )}
            {order.stripeSessionId && <p className="break-all font-mono text-xs text-ink-400">{order.stripeSessionId}</p>}
            {order.paymentStatus !== 'paid' && order.stripeSessionId && (
              <button className="btn-outline btn-sm w-full" onClick={sync} disabled={busy}>Check payment with Stripe</button>
            )}
          </div>

          <div className="card p-5">
            <h2 className="font-bold">History</h2>
            <ol className="mt-4 space-y-4 border-l border-ink-200 pl-4">
              {[...(order.history || [])].reverse().map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-500" />
                  <p className="font-semibold">{statusLabel(h.status)}</p>
                  {h.note && <p className="text-ink-600">{h.note}</p>}
                  <p className="text-xs text-ink-400">{formatDate(h.at)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </>
  );
}
