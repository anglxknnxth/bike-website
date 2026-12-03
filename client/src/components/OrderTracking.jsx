// Customer-facing delivery progress: a step timeline with dates, and a card with
// the courier, tracking number (copyable) and a link to the courier's tracker.
import toast from 'react-hot-toast';
import { formatDate } from '../api';
import { useSettings } from '../context/SettingsContext';

export const TRACK_STEPS = [
  { status: 'paid', label: 'Order confirmed', text: 'Payment received', icon: 'M5 13l4 4L19 7' },
  { status: 'processing', label: 'Preparing', text: 'Being assembled and packed', icon: 'M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5z' },
  { status: 'shipped', label: 'Shipped', text: 'Handed to the courier', icon: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z' },
  { status: 'out_for_delivery', label: 'Out for delivery', text: 'Arriving today', icon: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z' },
  { status: 'delivered', label: 'Delivered', text: 'Enjoy the ride!', icon: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6' },
];

/** When each step happened: statusTimes on newer orders, history entries on older ones. */
function stepTimes(order) {
  const times = { ...(order.statusTimes || {}) };
  for (const h of order.history || []) if (!times[h.status] || h.at > times[h.status]) times[h.status] = h.at;
  if (order.paidAt) times.paid = times.paid || order.paidAt;
  return times;
}

export function trackingLinkFor(order, couriers = []) {
  if (typeof order.trackingUrl === 'string' && /^https?:\/\//i.test(order.trackingUrl)) return order.trackingUrl;
  const c = couriers.find((x) => x.name === order.courier);
  if (!c?.trackingUrl) return '';
  return c.trackingUrl.includes('{tracking}') ? c.trackingUrl.replace('{tracking}', encodeURIComponent(order.trackingNumber || '')) : c.trackingUrl;
}

export function StatusTimeline({ order }) {
  if (!order || order.status === 'pending' || order.status === 'cancelled') return null;
  const reached = TRACK_STEPS.findIndex((s) => s.status === order.status);
  const times = stepTimes(order);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Delivery progress">
      {TRACK_STEPS.map((s, i) => {
        const done = i <= reached;
        const current = i === reached;
        return (
          <li key={s.status} className="relative flex flex-col items-center text-center" aria-current={current ? 'step' : undefined}>
            {i > 0 && <span className={`absolute right-1/2 top-4 h-0.5 w-full ${i <= reached ? 'bg-brand-500' : 'bg-ink-200'}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full ${done ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-400'} ${current ? 'ring-4 ring-brand-100' : ''}`}>
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={s.icon} />
              </svg>
            </span>
            <span className={`mt-2 text-[11px] font-semibold leading-tight sm:text-xs ${done ? 'text-ink-900' : 'text-ink-400'}`}>{s.label}</span>
            <span className="mt-0.5 hidden text-[11px] text-ink-500 sm:block">{done && times[s.status] ? formatDate(times[s.status]) : current ? s.text : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function TrackingCard({ order }) {
  const { settings } = useSettings();
  if (!order.courier && !order.trackingNumber && !order.eta) return null;
  if (order.inHouse) return <OwnDeliveryCard order={order} storeName={settings.storeName} />;
  const link = trackingLinkFor(order, settings.couriers);
  const copy = async () => {
    await navigator.clipboard.writeText(order.trackingNumber);
    toast.success('Tracking number copied');
  };
  return (
    <div className="grid gap-3 rounded-md bg-ink-50 px-4 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="space-y-1">
        <p><span className="text-ink-500">Courier:</span> <b>{order.courier || 'To be assigned'}</b></p>
        {order.trackingNumber && (
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-ink-500">Tracking no.:</span>
            <b className="font-mono">{order.trackingNumber}</b>
            <button type="button" onClick={copy} className="rounded border border-ink-300 px-2 py-0.5 text-xs font-semibold hover:bg-white">Copy</button>
          </p>
        )}
        {order.eta && order.status !== 'delivered' && (
          <p><span className="text-ink-500">Estimated delivery:</span> <b>{formatDate(`${order.eta}T12:00:00`, false)}</b></p>
        )}
      </div>
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
          Track with {order.courier || 'courier'} ↗
        </a>
      )}
    </div>
  );
}

/** Delivery by the store's own rider: no courier tracker, show the rider instead. */
function OwnDeliveryCard({ order, storeName }) {
  const r = order.rider;
  const done = order.status === 'delivered';
  return (
    <div className="grid gap-3 rounded-md bg-ink-50 px-4 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="flex gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white" aria-hidden="true">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5.5 17.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm13 0a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM5.5 14l4-7h6l3 7M9.5 7l3 7h-7M8 5h3" />
          </svg>
        </span>
        <div className="space-y-0.5">
          <p className="font-semibold">{done ? 'Delivered' : 'Delivering'} by {storeName || 'our'} rider</p>
          {r ? (
            <p>
              <b>{r.name}</b>
              {r.vehicle || r.plate ? <span className="text-ink-500"> · {[r.vehicle, r.plate].filter(Boolean).join(' ')}</span> : null}
            </p>
          ) : (
            <p className="text-ink-500">A rider will be assigned soon.</p>
          )}
          {!done && (order.eta || order.etaWindow) && (
            <p>
              <span className="text-ink-500">Delivery:</span>{' '}
              <b>{[order.eta ? formatDate(`${order.eta}T12:00:00`, false) : '', order.etaWindow].filter(Boolean).join(', ')}</b>
            </p>
          )}
          {done && order.receivedBy && <p><span className="text-ink-500">Received by:</span> <b>{order.receivedBy}</b></p>}
        </div>
      </div>
      {r?.phone && !done && (
        <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`} className="btn-primary btn-sm">Call rider</a>
      )}
    </div>
  );
}
