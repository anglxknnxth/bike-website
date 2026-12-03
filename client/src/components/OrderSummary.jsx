import { Link } from 'react-router-dom';
import { formatDate, formatPrice } from '../api';
import { Img, StatusBadge, statusLabel } from './ui';

const STEPS = ['paid', 'processing', 'shipped', 'delivered'];

export function StatusTimeline({ status }) {
  if (status === 'cancelled' || status === 'pending') return null;
  const reached = STEPS.indexOf(status);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => (
        <li key={s} className="text-center">
          <div className={`h-1.5 rounded-full ${i <= reached ? 'bg-brand-500' : 'bg-ink-100'}`} />
          <p className={`mt-2 text-xs font-medium ${i <= reached ? 'text-ink-900' : 'text-ink-400'}`}>{statusLabel(s)}</p>
        </li>
      ))}
    </ol>
  );
}

export function formatAddress(a = {}) {
  return [a.line1, a.barangay, a.city, a.province, a.zip].filter(Boolean).join(', ');
}

export default function OrderSummary({ order, className = '', linkItems = true }) {
  const price = (n) => formatPrice(n, order.currency || 'PHP');
  return (
    <div className={`card overflow-hidden ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 bg-ink-50 px-6 py-4">
        <div>
          <p className="font-mono text-sm font-bold">{order.orderNumber}</p>
          <p className="text-xs text-ink-500">Placed {formatDate(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <div className="space-y-6 p-6">
        <StatusTimeline status={order.status} />
        {order.trackingNumber || order.courier ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-md bg-ink-50 px-4 py-3 text-sm">
            <span><span className="text-ink-500">Courier:</span> <b>{order.courier || 'To be assigned'}</b></span>
            {order.trackingNumber && <span><span className="text-ink-500">Tracking no.:</span> <b className="font-mono">{order.trackingNumber}</b></span>}
          </div>
        ) : null}
        <ul className="divide-y divide-ink-100">
          {order.items.map((i, idx) => (
            <li key={idx} className="flex items-center gap-4 py-3">
              <Img src={i.image} alt="" className="h-14 w-16 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                {linkItems ? (
                  <Link to={`/product/${i.slug}`} className="text-sm font-semibold hover:text-brand-600">
                    {i.name}
                  </Link>
                ) : (
                  <p className="text-sm font-semibold">{i.name}</p>
                )}
                <p className="text-xs text-ink-500">
                  {[i.color, i.size].filter(Boolean).length ? `${[i.color, i.size].filter(Boolean).join(' / ')} · ` : ''}
                  {i.qty} × {price(i.price)}
                </p>
              </div>
              <span className="text-sm font-semibold">{price(i.lineTotal ?? i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1.5 border-t border-ink-100 pt-4 text-sm">
          <div className="flex justify-between">
            <span className="text-ink-500">Subtotal</span>
            <span>{price(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
              <span>-{price(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-ink-500">Shipping</span>
            <span>{order.shippingFee ? price(order.shippingFee) : 'Free'}</span>
          </div>
          <div className="flex justify-between pt-2 text-base font-extrabold">
            <span>Total</span>
            <span>{price(order.total)}</span>
          </div>
          {(order.refunds || []).map((r, idx) => (
            <div key={idx} className="flex justify-between text-red-600">
              <span>Refunded {formatDate(r.at, false)}</span>
              <span>-{price(r.amount)}</span>
            </div>
          ))}
        </div>
        <div className="grid gap-4 border-t border-ink-100 pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="font-semibold">Deliver to</p>
            <p className="text-ink-600">{order.customer.name}</p>
            <p className="text-ink-600">{formatAddress(order.customer.address)}</p>
          </div>
          <div>
            <p className="font-semibold">Contact</p>
            <p className="text-ink-600">{order.customer.email}</p>
            <p className="text-ink-600">{order.customer.phone}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
