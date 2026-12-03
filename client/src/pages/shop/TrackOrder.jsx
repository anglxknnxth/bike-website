import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useDocumentTitle } from '../../hooks';
import { ErrorBox, Field } from '../../components/ui';
import OrderSummary from '../../components/orderSummary';

export default function TrackOrder() {
  const [params] = useSearchParams();
  const { settings } = useSettings();
  const [form, setForm] = useState({ orderNumber: params.get('order') || '', email: '' });
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  useDocumentTitle('Track your order', settings.storeName);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      setOrder(await api.get(`/api/orders/track${qs(form)}`));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-x max-w-3xl py-14">
      <h1 className="heading text-5xl sm:text-6xl">Track your order</h1>
      <p className="mt-2 text-ink-500">Enter the order number from your confirmation and the email you used at checkout.</p>
      <form onSubmit={submit} className="card mt-8 grid gap-4 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Order number">
          <input className="input font-mono uppercase" required placeholder="PB-XXXXXX-XXXXX" value={form.orderNumber} onChange={(e) => setForm({ ...form, orderNumber: e.target.value })} />
        </Field>
        <Field label="Email">
          <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <button className="btn-dark py-3" disabled={loading}>
          {loading ? 'Checking...' : 'Track'}
        </button>
      </form>
      <div className="mt-8">
        <ErrorBox error={error} />
        {order && <OrderSummary order={order} />}
      </div>
    </div>
  );
}
