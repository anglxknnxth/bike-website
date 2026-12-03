import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useAuth } from '../../context/authContext';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { AdminIcon, PageHeader } from '../../components/admin/adminLayout';
import OrderSummary from '../../components/orderSummary';
import { ErrorBox, Field, Modal, Spinner, StatusBadge, statusLabel } from '../../components/ui';

const STATUSES = ['pending', 'paid', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];
// The normal path an order moves along, used by the "Next step" button.
const FLOW = ['paid', 'processing', 'shipped', 'out_for_delivery', 'delivered'];
const SHIP_STEPS = ['shipped', 'out_for_delivery'];
const PAYMENT_LABEL = { paid: 'Paid', unpaid: 'Not paid', refunded: 'Refunded', partially_refunded: 'Partly refunded' };

function Box({ title, children, tools }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between border-b border-ink-200 px-5 py-3">
        <h3 className="m-0 text-[1.1rem] font-normal">{title}</h3>
        {tools}
      </div>
      <div className="space-y-3 p-5 text-sm">{children}</div>
    </div>
  );
}

function RefundModal({ order, open, onClose, onDone }) {
  const { price } = useSettings();
  const refunded = (order.refunds || []).reduce((s, r) => s + r.amount, 0);
  const remaining = order.total - refunded;
  const [form, setForm] = useState({ amount: '', reason: '', restock: true });
  const [busy, setBusy] = useState(false);
  const full = !form.amount || Number(form.amount) >= remaining;
  const submit = async (e) => {
    e.preventDefault();
    if (!confirm(`Refund ${price(full ? remaining : Number(form.amount))} to the customer's card? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const o = await api.post(`/api/orders/${order.id}/refund`, { amount: full ? null : Number(form.amount), reason: form.reason, restock: full && form.restock });
      toast.success('Refund sent through Stripe');
      onDone(o);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Refund order">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-600">
          Paid {price(order.total)}
          {refunded > 0 && `, already refunded ${price(refunded)}`}. Up to <b>{price(remaining)}</b> can be refunded.
        </p>
        <Field label="Amount" hint="Leave empty for a full refund of the remaining balance">
          <input className="input" type="number" min="1" max={remaining} step="0.01" placeholder={String(remaining)} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </Field>
        <Field label="Reason (optional)">
          <input className="input" placeholder="e.g. Damaged on delivery" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </Field>
        {full && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.restock} onChange={(e) => setForm({ ...form, restock: e.target.checked })} />
            Put the items back in stock
          </label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-danger" disabled={busy}>{busy ? 'Refunding...' : full ? 'Refund in full' : 'Refund amount'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AddressModal({ order, open, onClose, onDone }) {
  const [c, setC] = useState(() => structuredClone(order.customer));
  const [busy, setBusy] = useState(false);
  const setA = (k) => (e) => setC((x) => ({ ...x, address: { ...x.address, [k]: e.target.value } }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      onDone(await api.patch(`/api/orders/${order.id}/details`, { customer: { name: c.name, phone: c.phone, address: c.address } }));
      toast.success('Delivery details updated');
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Edit delivery details">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className="input" required value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
        <Field label="Phone"><input className="input" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></Field>
        <Field label="Street" className="sm:col-span-2"><input className="input" value={c.address?.line1 || ''} onChange={setA('line1')} /></Field>
        <Field label="Barangay"><input className="input" value={c.address?.barangay || ''} onChange={setA('barangay')} /></Field>
        <Field label="City"><input className="input" value={c.address?.city || ''} onChange={setA('city')} /></Field>
        <Field label="Province"><input className="input" value={c.address?.province || ''} onChange={setA('province')} /></Field>
        <Field label="ZIP"><input className="input" value={c.address?.zip || ''} onChange={setA('zip')} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>Save</button>
        </div>
      </form>
    </Modal>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { price } = useSettings();
  const { data: order, error, reload, setData } = useFetch(`/api/orders/${id}`);
  const { data: couriers } = useFetch('/api/orders/couriers');
  const { data: riders } = useFetch('/api/riders');
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [ship, setShip] = useState({ courier: '', trackingNumber: '', trackingUrl: '', eta: '', etaWindow: '', riderId: '' });
  const [receivedBy, setReceivedBy] = useState('');
  const [internal, setInternal] = useState('');
  const [busy, setBusy] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const canRefund = ['owner', 'manager'].includes(user?.adminRole);

  useEffect(() => {
    if (order) {
      setStatus(order.status);
      setShip({ courier: order.courier || '', trackingNumber: order.trackingNumber || '', trackingUrl: typeof order.trackingUrl === 'string' ? order.trackingUrl : '', eta: order.eta || '', etaWindow: order.etaWindow || '', riderId: order.rider?.id || '' });
      setReceivedBy(order.receivedBy || '');
    }
  }, [order]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!order) return <Spinner />;

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      setData(await fn());
      if (ok) toast.success(ok);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const update = async (e) => {
    e.preventDefault();
    if (status === 'cancelled' && order.paymentStatus === 'paid' && !confirm('This order is paid. Cancelling puts the items back in stock but does NOT refund the customer. Use "Refund" for that. Continue?')) return;
    if (SHIP_STEPS.includes(status) && !ship.courier) return toast.error('Choose the courier for this shipment');
    const ok = await run(() => api.patch(`/api/orders/${id}`, { status, note, receivedBy, ...(SHIP_STEPS.includes(status) ? ship : {}) }), `Order marked as ${statusLabel(status)}`);
    if (ok) setNote('');
  };

  const sync = () => run(() => api.post(`/api/orders/${id}/sync-payment`), 'Checked with Stripe');
  const saveTracking = () => run(() => api.patch(`/api/orders/${id}/details`, ship), 'Shipping details saved');
  const addNote = async (e) => {
    e.preventDefault();
    if (await run(() => api.post(`/api/orders/${id}/notes`, { text: internal }), 'Note added')) setInternal('');
  };
  const refunded = (order.refunds || []).reduce((s, r) => s + r.amount, 0);
  const nextStep = order.paymentStatus === 'paid' ? FLOW[FLOW.indexOf(order.status) + 1] : null;
  const shipChanged = ['courier', 'trackingNumber', 'trackingUrl', 'eta', 'etaWindow'].some((k) => (ship[k] || '') !== (typeof order[k] === 'string' ? order[k] : '')) || ship.riderId !== (order.rider?.id || '');
  const inHouse = Boolean((couriers || []).find((c) => c.name === ship.courier)?.inHouse);
  const shipFields = (
    <>
      <Field label="Courier">
        <select className="input" value={ship.courier} onChange={(e) => setShip({ ...ship, courier: e.target.value })}>
          <option value="">Choose courier</option>
          {(couriers || []).map((c) => <option key={c.name} value={c.name}>{c.name}{c.inHouse ? ' (our riders)' : ''}</option>)}
        </select>
      </Field>
      {inHouse ? (
        <>
          <Field label="Rider" hint={riders?.length ? undefined : 'Add riders in Deliveries > Riders first'}>
            <select className="input" value={ship.riderId} onChange={(e) => setShip({ ...ship, riderId: e.target.value })}>
              <option value="">Assign later</option>
              {(riders || []).filter((r) => r.active || r.id === ship.riderId).map((r) => (
                <option key={r.id} value={r.id}>{r.name}{r.plate ? ` · ${r.plate}` : ''}</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Delivery date"><input className="input" type="date" value={ship.eta} onChange={(e) => setShip({ ...ship, eta: e.target.value })} /></Field>
            <Field label="Time window"><input className="input" placeholder="2PM to 5PM" value={ship.etaWindow} onChange={(e) => setShip({ ...ship, etaWindow: e.target.value })} /></Field>
          </div>
        </>
      ) : (
        <>
          <Field label="Tracking number"><input className="input font-mono" value={ship.trackingNumber} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} /></Field>
          <Field label="Tracking link (optional)" hint="Paste the Lalamove/Grab share link, or a direct courier link">
            <input className="input" type="url" placeholder="https://" value={ship.trackingUrl} onChange={(e) => setShip({ ...ship, trackingUrl: e.target.value })} />
          </Field>
          <Field label="Estimated delivery"><input className="input" type="date" value={ship.eta} onChange={(e) => setShip({ ...ship, eta: e.target.value })} /></Field>
        </>
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        actions={
          <>
            <Link to="/admin/orders" className="btn-outline btn-sm">← All orders</Link>
            <Link to={`/admin/orders/${order.id}/print`} target="_blank" className="btn-outline btn-sm inline-flex items-center gap-1">
              <AdminIcon name="print" className="h-4 w-4" /> Invoice / packing slip
            </Link>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <OrderSummary order={order} linkItems={false} />
          {order.notes && (
            <Box title="Customer notes">
              <p className="whitespace-pre-line text-ink-700">{order.notes}</p>
            </Box>
          )}
          <Box title="Internal notes" tools={<span className="text-xs text-ink-500">Only staff can see these</span>}>
            {(order.adminNotes || []).length === 0 && <p className="text-ink-500">No notes yet.</p>}
            <ul className="space-y-3">
              {(order.adminNotes || []).map((n) => (
                <li key={n.id} className="rounded border-l-4 border-[#17a2b8] bg-ink-50 px-3 py-2">
                  <p className="whitespace-pre-line text-ink-800">{n.text}</p>
                  <p className="mt-1 text-xs text-ink-500">{n.by} · {formatDate(n.at)}</p>
                </li>
              ))}
            </ul>
            <form onSubmit={addNote} className="flex gap-2">
              <input className="input" placeholder="e.g. Customer asked for afternoon delivery" value={internal} onChange={(e) => setInternal(e.target.value)} />
              <button className="btn-primary shrink-0" disabled={busy || !internal.trim()}>Add note</button>
            </form>
          </Box>
          <Box title="History">
            <ol className="space-y-4 border-l border-ink-300 pl-4">
              {[...(order.history || [])].reverse().map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#007bff]" />
                  <p className="font-semibold">{statusLabel(h.status)}</p>
                  {h.note && <p className="text-ink-600">{h.note}</p>}
                  <p className="text-xs text-ink-500">{formatDate(h.at)}</p>
                </li>
              ))}
            </ol>
          </Box>
        </div>

        <div className="space-y-4">
          <form onSubmit={update} className="card">
            <div className="flex items-center justify-between border-b border-ink-200 px-5 py-3">
              <h3 className="m-0 text-[1.1rem] font-normal">Status</h3>
              <StatusBadge status={order.status} />
            </div>
            <div className="space-y-3 p-5">
              {nextStep && (
                <button
                  type="button"
                  className="btn-primary w-full"
                  disabled={busy}
                  onClick={() => {
                    setStatus(nextStep);
                    if (nextStep !== 'delivered' && (!SHIP_STEPS.includes(nextStep) || ship.courier)) run(() => api.patch(`/api/orders/${id}`, { status: nextStep, ...(SHIP_STEPS.includes(nextStep) ? ship : {}) }), `Order marked as ${statusLabel(nextStep)}`);
                    else toast(nextStep === 'delivered' ? 'Add who received it (optional), then click Update order' : 'Add the courier below, then click Update order', { icon: '🚚' });
                  }}
                >
                  Next step: {statusLabel(nextStep)} →
                </button>
              )}
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Order status">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{statusLabel(s)}</option>
                ))}
              </select>
              {SHIP_STEPS.includes(status) && status !== order.status && <div className="space-y-3 rounded bg-ink-50 p-3">{shipFields}</div>}
              {status === 'delivered' && status !== order.status && (
                <Field label="Received by (optional)" hint="Name of the person who received the parcel">
                  <input className="input" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} />
                </Field>
              )}
              <Field label="Note for the customer (optional)" hint="Saved to the order history the customer sees">
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <button className="btn-primary w-full" disabled={busy || (status === order.status && !note)}>Update order</button>
            </div>
          </form>

          <Box title="Shipping">
            {shipFields}
            <button
              type="button"
              className="btn-outline btn-sm"
              disabled={busy || !shipChanged}
              onClick={saveTracking}
            >
              Save tracking
            </button>
            <div className="border-t border-ink-200 pt-3">
              <p className="font-semibold">Deliver to</p>
              <p className="text-ink-700">{order.customer.name} · {order.customer.phone}</p>
              <p className="text-ink-600">{[order.customer.address?.line1, order.customer.address?.barangay, order.customer.address?.city, order.customer.address?.province, order.customer.address?.zip].filter(Boolean).join(', ')}</p>
              <button type="button" className="mt-2 text-[#007bff] hover:underline" onClick={() => setAddressOpen(true)}>Edit delivery details</button>
            </div>
          </Box>

          <Box title="Payment">
            <div className="flex justify-between">
              <span className="text-ink-500">Status</span>
              <span className={`badge ${order.paymentStatus === 'paid' ? 'bg-success' : order.paymentStatus?.includes('refund') ? 'bg-danger' : 'bg-warning'}`}>{PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus}</span>
            </div>
            {order.paidAt && (
              <div className="flex justify-between">
                <span className="text-ink-500">Paid at</span>
                <span>{formatDate(order.paidAt)}</span>
              </div>
            )}
            {order.couponCode && (
              <div className="flex justify-between">
                <span className="text-ink-500">Coupon</span>
                <span>{order.couponCode} (-{price(order.discount)})</span>
              </div>
            )}
            {refunded > 0 && (
              <div className="flex justify-between text-red-600">
                <span>Refunded</span>
                <span>{price(refunded)}</span>
              </div>
            )}
            {order.customerId && (
              <Link to={`/admin/customers/${order.customerId}`} className="block text-[#007bff] hover:underline">View customer profile →</Link>
            )}
            {order.stripeSessionId && <p className="break-all font-mono text-xs text-ink-400">{order.stripeSessionId}</p>}
            <div className="flex flex-wrap gap-2">
              {order.paymentStatus !== 'paid' && order.paymentStatus !== 'partially_refunded' && order.stripeSessionId && (
                <button className="btn-outline btn-sm" onClick={sync} disabled={busy}>Check payment with Stripe</button>
              )}
              {canRefund && ['paid', 'partially_refunded'].includes(order.paymentStatus) && (
                <button className="btn-danger btn-sm" onClick={() => setRefundOpen(true)}>Refund</button>
              )}
            </div>
          </Box>
        </div>
      </div>
      {refundOpen && <RefundModal order={order} open onClose={() => setRefundOpen(false)} onDone={setData} />}
      {addressOpen && <AddressModal order={order} open onClose={() => setAddressOpen(false)} onDone={setData} />}
    </>
  );
}
