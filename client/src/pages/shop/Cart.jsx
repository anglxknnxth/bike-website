import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useCustomer } from '../../context/CustomerContext';
import { useSettings } from '../../context/SettingsContext';
import { useDocumentTitle } from '../../hooks';
import { EmptyState, Img, QtyStepper } from '../../components/ui';

export default function Cart() {
  const { items, subtotal, setQty, remove } = useCart();
  const { customer } = useCustomer();
  const { price, freeShipping, settings } = useSettings();
  useDocumentTitle('Cart', settings.storeName);

  if (!items.length) {
    return (
      <div className="container-x py-16">
        <EmptyState title="Your cart is empty" text="Find your next ride in the shop." action={<Link to="/shop" className="btn-primary">Shop bikes</Link>} />
      </div>
    );
  }

  return (
    <div className="container-x py-10">
      <h1 className="heading text-5xl sm:text-6xl">Your cart</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <ul className="divide-y divide-ink-100 border-y border-ink-100">
          {items.map((i) => (
            <li key={i.key} className="flex gap-5 py-6">
              <Link to={`/product/${i.slug}`} className="shrink-0">
                <Img src={i.image} alt={i.name} className="h-28 w-36 rounded-2xl object-cover" />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <Link to={`/product/${i.slug}`} className="font-display text-lg font-bold hover:text-brand-600">
                      {i.name}
                    </Link>
                    {(i.color || i.size) && <p className="text-sm text-ink-500">{[i.color, i.size].filter(Boolean).join(" / ")}</p>}
                    <p className="text-sm text-ink-500">{price(i.price)} each</p>
                  </div>
                  <p className="text-lg font-bold">{price(i.price * i.qty)}</p>
                </div>
                <div className="mt-auto flex items-center gap-4 pt-3">
                  <QtyStepper size="sm" value={i.qty} max={i.stock} onChange={(q) => setQty(i.key, q)} />
                  <button className="text-sm font-medium text-ink-400 hover:text-red-600" onClick={() => remove(i.key)}>
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-28">
          <h2 className="text-lg font-bold">Order summary</h2>
          <div className="flex justify-between text-sm">
            <span className="text-ink-500">Subtotal</span>
            <span className="font-semibold">{price(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-ink-500">Shipping</span>
            <span className="text-ink-500">Calculated at checkout</span>
          </div>
          {freeShipping.threshold > 0 && (
            <p className="text-xs text-ink-500">
              {subtotal >= freeShipping.threshold
                ? `You get ${freeShipping.maxSubsidy ? `up to ${price(freeShipping.maxSubsidy)} off shipping` : 'free shipping'}.`
                : `Spend ${price(freeShipping.threshold - subtotal)} more to get ${freeShipping.maxSubsidy ? `up to ${price(freeShipping.maxSubsidy)} off shipping` : 'free shipping'}.`}
            </p>
          )}
          <div className="flex justify-between border-t border-ink-100 pt-4 text-lg font-extrabold">
            <span>Subtotal</span>
            <span>{price(subtotal)}</span>
          </div>
          <Link to={customer ? '/checkout' : '/login?next=%2Fcheckout'} className="btn-primary w-full py-3">
            {customer ? 'Proceed to checkout' : 'Log in to check out'}
          </Link>
          <Link to="/shop" className="block text-center text-sm font-medium text-ink-500 hover:text-ink-900">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
