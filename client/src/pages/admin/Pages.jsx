import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, formatDate } from '../../api';
import { useFetch } from '../../hooks';
import { PageHeader } from '../../components/admin/adminLayout';
import SitePreview from '../../components/admin/sitePreview';
import { ErrorBox, Field, Modal, Spinner } from '../../components/ui';

const EMPTY = { title: '', slug: '', body: '', showInFooter: true, published: true, order: 10 };

function PageForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState({ ...EMPTY, ...initial });
  const [tab, setTab] = useState('write');
  const [focus, setFocus] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (initial?.id) await api.put(`/api/pages/${initial.id}`, f);
      else await api.post('/api/pages', f);
      toast.success('Page saved');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_220px_100px]">
        <Field label="Title"><input className="input" required value={f.title} onChange={set('title')} onFocus={() => setFocus('page.title')} onBlur={() => setFocus(null)} /></Field>
        <Field label="URL" hint={`/page/${f.slug || 'auto-from-title'}`}><input className="input" value={f.slug} onChange={set('slug')} placeholder="auto" /></Field>
        <Field label="Order"><input className="input" type="number" value={f.order} onChange={set('order')} /></Field>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label m-0">Content</span>
          <div className="flex rounded bg-ink-100 p-0.5 text-sm">
            {['write', 'preview'].map((t) => (
              <button type="button" key={t} onClick={() => setTab(t)} className={`rounded px-3 py-1 capitalize ${tab === t ? 'bg-white shadow-sm' : 'text-ink-500'}`}>{t}</button>
            ))}
          </div>
        </div>
        {tab === 'write' ? (
          <textarea className="input min-h-[360px] font-mono text-sm" value={f.body} onChange={set('body')} />
        ) : (
          <SitePreview kind="page" path={`/page/${initial?.id && initial.slug ? initial.slug : '__preview'}`} draft={{ ...f, updatedAt: new Date().toISOString() }} height={520} highlight={focus} />
        )}
        <p className="mt-1 text-xs text-ink-500">Leave an empty line between paragraphs. Start a line with "## " for a heading and "- " for a bullet point.</p>
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.published} onChange={set('published')} /> Published</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.showInFooter} onChange={set('showInFooter')} /> Show link in footer</label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save page'}</button>
      </div>
    </form>
  );
}

export default function Pages() {
  const { data: pages, error, reload } = useFetch('/api/pages/admin/all');
  const [editing, setEditing] = useState(null);
  const remove = async (p) => {
    if (!confirm(`Delete the page "${p.title}"?`)) return;
    try {
      await api.del(`/api/pages/${p.id}`);
      toast.success('Page deleted');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <>
      <PageHeader title="Pages" subtitle="FAQ, policies and other info pages" actions={<button className="btn-primary btn-sm" onClick={() => setEditing({})}>+ New page</button>} />
      <div className="mb-4 rounded border-l-4 border-[#ffc107] bg-[var(--admin-surface)] p-4 text-sm shadow-sm">
        The starter pages are a template written for a Philippine bike shop. Read them and change anything that does not match how your store works,
        especially the Privacy policy and Returns and warranty.
      </div>
      {error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !pages ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr>
                <th className="admin-th">Title</th>
                <th className="admin-th">URL</th>
                <th className="admin-th">Footer</th>
                <th className="admin-th">Updated</th>
                <th className="admin-th" />
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.id} className="border-t border-ink-200">
                  <td className="admin-td"><b>{p.title}</b> {!p.published && <span className="badge bg-secondary ml-1">Draft</span>}</td>
                  <td className="admin-td"><a href={`/page/${p.slug}`} target="_blank" rel="noreferrer" className="font-mono text-sm text-[#007bff] hover:underline">/page/{p.slug}</a></td>
                  <td className="admin-td">{p.showInFooter ? 'Yes' : 'No'}</td>
                  <td className="admin-td text-ink-600">{formatDate(p.updatedAt, false)}</td>
                  <td className="admin-td whitespace-nowrap text-right">
                    <button className="btn-outline btn-sm mr-1" onClick={() => setEditing(p)}>Edit</button>
                    <button className="btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit: ${editing.title}` : 'New page'} wide>
        {editing && <PageForm initial={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      </Modal>
    </>
  );
}
