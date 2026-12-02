import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api';

export default function NewsletterForm({ dark = false }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/api/newsletter', { email });
      toast.success(res.alreadySubscribed ? 'You are already subscribed' : 'Thanks for subscribing!');
      setEmail('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex w-full max-w-md">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Your email address"
        aria-label="Email address"
        className={`min-w-0 flex-1 rounded-l-[3px] border px-4 py-3 text-sm focus:outline-none ${dark ? 'border-ink-700 bg-ink-900 text-white placeholder:text-ink-500 focus:border-white' : 'border-ink-300 bg-white focus:border-ink-950'}`}
      />
      <button className={`${dark ? 'btn-accent' : 'btn-primary'} rounded-l-none`} disabled={busy}>
        {busy ? '...' : 'Subscribe'}
      </button>
    </form>
  );
}
