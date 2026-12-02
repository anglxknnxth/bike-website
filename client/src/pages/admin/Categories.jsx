import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/AdminLayout';
import ImageUploader from '../../components/admin/ImageUploader';
import { EmptyState, ErrorBox, Field, Img, Modal, Spinner } from '../../components/ui';

const EMPTY = { name: '', slug: '', description: '', order: '', image: '' };

export default function Categories() {
  const { data: categories, loading, error, reload } = useFetch('/api/categories');
  const [editing, setEditing] = useState(null); // null | 'new' | category
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const open = (c) => {
    setEditing(c);
    setForm(c === 'new' ? { ...EMPTY, order: (categories?.length || 0) + 1 } : { ...EMPTY, ...c });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing === 'new') {
        const created = await api.post('/api/categories', form);
        toast.success(`Created. Images will go to /uploads/${created.slug}/`);
        setEditing(created);
        setForm({ ...EMPTY, ...created });
      } else {
        const saved = await api.put(`/api/categories/${editing.id}`, form);
        if (saved.slug !== editing.slug) toast.success(`Folder renamed to /uploads/${saved.slug}/`);
        else toast.success('Category saved');
        setEditing(null);
      }
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try {
      await api.del(`/api/categories/${c.id}`);
      toast.success('Category deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Categories" subtitle="Each category has its own image folder in server/uploads" actions={<button className="btn-primary" onClick={() => open('new')}>+ Add category</button>} />
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : loading && !categories ? (
        <Spinner />
      ) : !categories.length ? (
        <EmptyState title="No categories yet" action={<button className="btn-primary" onClick={() => open('new')}>Add category</button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="card overflow-hidden">
              <Img src={c.image} alt={c.name} className="aspect-[16/9] w-full object-cover" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-lg font-bold">{c.name}</p>
                    <p className="font-mono text-xs text-ink-400">/uploads/{c.slug}/</p>
                  </div>
                  <span className="badge bg-ink-100 text-ink-600">{c.productCount} products</span>
                </div>
                {c.description && <p className="mt-2 line-clamp-2 text-sm text-ink-500">{c.description}</p>}
                <div className="mt-4 flex gap-2">
                  <button className="btn-outline btn-sm" onClick={() => open(c)}>Edit</button>
                  <button className="btn-ghost btn-sm text-red-600 hover:bg-red-50" onClick={() => remove(c)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === 'new' ? 'New category' : 'Edit category'}>
        <form onSubmit={save} className="space-y-4">
          <Field label="Name">
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Slug / folder name" hint={editing === 'new' ? 'Leave empty to generate from the name' : 'Changing this renames the image folder and updates all image links'}>
            <input className="input font-mono" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </Field>
          <Field label="Description">
            <textarea className="input min-h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label="Display order">
            <input className="input" type="number" min="0" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} />
          </Field>
          <div>
            <span className="label">Category image</span>
            <ImageUploader
              multiple={false}
              folder={editing && editing !== 'new' ? editing.slug : null}
              value={form.image}
              onChange={(image) => setForm({ ...form, image })}
              disabledText="Save the category first, then you can add an image."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>Close</button>
            <button className="btn-primary" disabled={saving}>{saving ? 'Saving...' : editing === 'new' ? 'Create category' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
