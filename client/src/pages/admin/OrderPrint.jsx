// Printable invoice + packing slip. Opens in a new tab without the admin chrome.
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { formatDate, formatPrice } from '../../api';
import { useSettings } from '../../context/settingsContext';
import { useFetch } from '../../hooks';
import { ErrorBox, Spinner } from '../../components/ui';

const addr = (a = {}) => [a.line1, a.barangay, a.city, a.province, a.zip].filter(Boolean).join(', ');

function Header({ settings, title, order }) {
  const c = settings.contact || {};
  return (
    <div className="flex items-start justify-between border-b-2 border-black pb-4">
      <div>
        <p className="text-2xl font-bold">{settings.storeName}</p>
        {settings.business?.legalName && <p>{settings.business.legalName}</p>}
        {c.address && <p>{c.address}</p>}
        <p>{[c.phone, c.email].filter(Boolean).join(' · ')}</p>
        {settings.business?.tin && <p>TIN: {settings.business.tin}</p>}
      </div>
      <div className="text-right">
        <p className="text-2xl font-bold uppercase">{title}</p>
        <p className="font-mono">{order.orderNumber}</p>
        <p>Date: {formatDate(order.createdAt, false)}</p>
        {order.paidAt && <p>Paid: {formatDate(order.paidAt, false)}</p>}
      </div>
    </div>
  );
}

export default function OrderPrint() {
  const { id } = useParams();
  const { settings } = useSettings();
  const { data: order, error } = useFetch(`/api/orders/${id}`);
  useEffect(() => {
    if (order) {
      document.title = `${order.orderNumber} invoice`;
      const t = setTimeout(() => window.print(), 600);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [order]);

  if (error) return <div className="p-8"><ErrorBox error={error} /></div>;
  if (!order) return <Spinner />;
  const price = (n) => formatPrice(n, order.currency || 'PHP');
  const refunded = (order.refunds || []).reduce((s, r) => s + r.amount, 0);
  const variant = (i) => [i.color, i.size].filter(Boolean).join(' / ');

  return (
    <div className="print-doc mx-auto max-w-[800px] bg-white p-8 text-[13px] leading-snug text-black">
      <div className="no-print mb-6 flex gap-2">
        <button className="rounded bg-[#007bff] px-4 py-2 text-white" onClick={() => window.print()}>Print</button>
        <button className="rounded border px-4 py-2" onClick={() => window.close()}>Close</button>
      </div>

      {/* Invoice */}
      <section>
        <Header settings={settings} title="Invoice" order={order} />
        <div className="mt-4 grid grid-cols-2 gap-6">
          <div>
            <p className="font-bold uppercase">Bill to</p>
            <p>{order.customer.name}</p>
            <p>{order.customer.email}</p>
            <p>{order.customer.phone}</p>
          </div>
          <div>
            <p className="font-bold uppercase">Ship to</p>
            <p>{order.customer.name}</p>
            <p>{addr(order.customer.address)}</p>
          </div>
        </div>
        <table className="mt-5 w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-1.5">Item</th>
              <th className="py-1.5">SKU</th>
              <th className="py-1.5 text-right">Qty</th>
              <th className="py-1.5 text-right">Price</th>
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i, idx) => (
              <tr key={idx} className="border-b border-gray-300">
                <td className="py-1.5">{i.name}{variant(i) ? ` (${variant(i)})` : ''}</td>
                <td className="py-1.5 font-mono text-[11px]">{i.sku || ''}</td>
                <td className="py-1.5 text-right">{i.qty}</td>
                <td className="py-1.5 text-right">{price(i.price)}</td>
                <td className="py-1.5 text-right">{price(i.lineTotal ?? i.price * i.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto mt-3 w-64 space-y-1">
          <div className="flex justify-between"><span>Subtotal</span><span>{price(order.subtotal)}</span></div>
          {order.discount > 0 && <div className="flex justify-between"><span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span><span>-{price(order.discount)}</span></div>}
          <div className="flex justify-between"><span>Shipping</span><span>{order.shippingFee ? price(order.shippingFee) : 'Free'}</span></div>
          <div className="flex justify-between border-t-2 border-black pt-1 text-base font-bold"><span>Total</span><span>{price(order.total)}</span></div>
          {refunded > 0 && <div className="flex justify-between"><span>Refunded</span><span>-{price(refunded)}</span></div>}
          <p className="pt-1 text-[11px]">Prices include VAT where applicable. Payment: {order.paymentStatus === 'paid' ? 'Paid by card (Stripe)' : order.paymentStatus}</p>
        </div>
        {settings.business?.invoiceNote && <p className="mt-6 whitespace-pre-line text-[11px]">{settings.business.invoiceNote}</p>}
      </section>

      {/* Packing slip */}
      <section className="page-break mt-12">
        <Header settings={settings} title="Packing slip" order={order} />
        <div className="mt-4 grid grid-cols-2 gap-6">
          <div>
            <p className="font-bold uppercase">Ship to</p>
            <p className="text-base font-bold">{order.customer.name}</p>
            <p>{order.customer.phone}</p>
            <p>{addr(order.customer.address)}</p>
          </div>
          <div>
            <p className="font-bold uppercase">Shipment</p>
            <p>Courier: {order.courier || '____________'}</p>
            <p>Tracking: {order.trackingNumber || '____________'}</p>
          </div>
        </div>
        <table className="mt-5 w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="w-10 py-1.5">✓</th>
              <th className="py-1.5">Item</th>
              <th className="py-1.5">Option</th>
              <th className="py-1.5">SKU</th>
              <th className="py-1.5 text-right">Qty</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i, idx) => (
              <tr key={idx} className="border-b border-gray-300">
                <td className="py-2"><span className="inline-block h-4 w-4 border border-black" /></td>
                <td className="py-2">{i.name}</td>
                <td className="py-2">{variant(i) || '-'}</td>
                <td className="py-2 font-mono text-[11px]">{i.sku || ''}</td>
                <td className="py-2 text-right text-base font-bold">{i.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {order.notes && (
          <div className="mt-4 border border-black p-3">
            <p className="font-bold uppercase">Customer notes</p>
            <p className="whitespace-pre-line">{order.notes}</p>
          </div>
        )}
        <div className="mt-10 grid grid-cols-2 gap-10 text-[11px]">
          <div className="border-t border-black pt-1">Packed by / date</div>
          <div className="border-t border-black pt-1">Received by (customer signature)</div>
        </div>
      </section>
    </div>
  );
}
