import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, qs } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import { EmptyState, ErrorBox, Img, Spinner } from '../../components/ui';

export default function Products() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const { data: categories } = useFetch('/api/categories');
  const { data: products, loading, error, reload, setData } = useFetch(`/api/products/admin/all${qs({ q, category, sort: 'name' })}`);
  const { price } = useSettings();

  const toggle = async (p, field) => {
    const next = { ...p, [field]: !p[field] };
    setData(products.map((x) => (x.id === p.id ? next : x)));
    try {
      await api.put(`/api/products/${p.id}`, next);
    } catch (err) {
      toast.error(err.message);
      reload();
    }
  };

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"? Its images will also be deleted. This cannot be undone.`)) return;
    try {
      await api.del(`/api/products/${p.id}`);
      toast.success('Product deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Products" subtitle={products ? `${products.length} products` : ''} actions={<Link to="/admin/products/new" className="btn-primary">+ Add product</Link>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Search name, brand, specs" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {(categories || []).map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !products ? (
        <Spinner />
      ) : products.length === 0 ? (
        <EmptyState title="No products" text={q || category ? 'Nothing matches your filters.' : 'Add your first bike.'} action={<Link to="/admin/products/new" className="btn-primary">Add product</Link>} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-ink-100 bg-ink-50">
              <tr>
                <th className="admin-th">Product</th>
                <th className="admin-th">Category</th>
                <th className="admin-th text-right">Price</th>
                <th className="admin-th text-right">Stock</th>
                <th className="admin-th text-center">Featured</th>
                <th className="admin-th text-center">Visible</th>
                <th className="admin-th" />
              </tr>
            </thead>
            <tbody className={`divide-y divide-ink-100 ${loading ? 'opacity-60' : ''}`}>
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-ink-50/60">
                  <td className="admin-td">
                    <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      <Img src={p.images?.[0]} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                      <span>
                        <span className="block font-semibold hover:text-brand-600">{p.name}</span>
                        <span className="block text-xs text-ink-400">{p.sku || p.slug}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="admin-td text-ink-600">{p.category?.name || <span className="text-red-600">None</span>}</td>
                  <td className="admin-td text-right font-semibold">{price(p.price)}</td>
                  <td className={`admin-td text-right font-semibold ${p.stock === 0 ? 'text-red-600' : p.stock <= 3 ? 'text-amber-600' : ''}`}>{p.stock}</td>
                  <td className="admin-td text-center">
                    <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={p.featured} onChange={() => toggle(p, 'featured')} aria-label="Featured" />
                  </td>
                  <td className="admin-td text-center">
                    <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={p.active} onChange={() => toggle(p, 'active')} aria-label="Visible in store" />
                  </td>
                  <td className="admin-td whitespace-nowrap text-right">
                    <Link to={`/admin/products/${p.id}`} className="btn-ghost btn-sm">Edit</Link>
                    <button onClick={() => remove(p)} className="btn-ghost btn-sm text-red-600 hover:bg-red-50">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
