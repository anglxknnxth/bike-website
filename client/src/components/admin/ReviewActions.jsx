// Pin / hide / reply buttons shared by the admin Reviews page and the dashboard card.
import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api';
import { Modal } from '../ui';

export function ReplyModal({ review, onClose, onSaved }) {
  const [text, setText] = useState(review?.reply?.text || '');
  const [busy, setBusy] = useState(false);
  if (!review) return null;
  const save = async (value) => {
    setBusy(true);
    try {
      onSaved(await api.patch(`/api/reviews/${review.id}`, { reply: value }));
      toast.success(value ? 'Reply posted' : 'Reply removed');
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={`Reply to ${review.name}`}>
      <blockquote className="mb-4 rounded bg-ink-50 p-3 text-sm text-ink-700">{review.body}</blockquote>
      <textarea className="input min-h-28" placeholder="Thank the customer or answer their question. Shown under the review." value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 flex justify-between">
        {review.reply ? <button className="btn-outline btn-sm" disabled={busy} onClick={() => save('')}>Remove reply</button> : <span />}
        <div className="flex gap-2">
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || !text.trim()} onClick={() => save(text)}>Post reply</button>
        </div>
      </div>
    </Modal>
  );
}

export default function ReviewActions({ review, onChange, compact = false, canEdit = true }) {
  const [busy, setBusy] = useState(false);
  const [replying, setReplying] = useState(false);
  const patch = async (body, msg) => {
    setBusy(true);
    try {
      onChange(await api.patch(`/api/reviews/${review.id}`, { ...body, seen: true }));
      if (msg) toast.success(msg);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  if (!canEdit) return null;
  const sm = 'btn-sm';
  return (
    <>
      <div className="flex flex-wrap justify-end gap-1">
        <button
          className={`${review.pinned ? 'btn-primary' : 'btn-outline'} ${sm}`}
          disabled={busy || review.hidden}
          title={review.hidden ? 'Show the review first' : 'Pinned reviews appear first and on the home page'}
          onClick={() => patch({ pinned: !review.pinned }, review.pinned ? 'Unpinned' : 'Pinned to the top and the home page')}
        >
          {review.pinned ? '📌 Pinned' : 'Pin'}
        </button>
        <button className={`${review.hidden ? 'btn-primary' : 'btn-outline'} ${sm}`} disabled={busy} onClick={() => patch({ hidden: !review.hidden }, review.hidden ? 'Review is visible again' : 'Review hidden from the store')}>
          {review.hidden ? 'Show' : 'Hide'}
        </button>
        {!compact && <button className={`btn-outline ${sm}`} disabled={busy} onClick={() => setReplying(true)}>{review.reply ? 'Edit reply' : 'Reply'}</button>}
      </div>
      {replying && <ReplyModal review={review} onClose={() => setReplying(false)} onSaved={onChange} />}
    </>
  );
}
