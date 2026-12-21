'use client';

import { FormEvent, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { fieldClass } from '@/components/dashboard-ui';

export function ComingSoonNotify({ slug }: { slug: string }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const res = await fetch(`${API}/catalog/products/${encodeURIComponent(slug)}/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setMsg(apiErrorMessage(payload, 'Could not save that email.'));
      return;
    }
    setMsg('We will write when this piece is in Dublin.');
    setEmail('');
  }

  return (
    <div className="mt-6 space-y-3">
      <p className="text-sm text-ink/70">Leave your email and we will write when it is ready to buy.</p>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className={fieldClass}
        />
        <button type="submit" disabled={busy} className="shrink-0 whitespace-nowrap rounded-full bg-primary px-6 py-3 text-cream disabled:opacity-50">
          {busy ? 'Saving…' : 'Notify me'}
        </button>
      </form>
      {msg ? <p className="text-sm text-ink/70">{msg}</p> : null}
    </div>
  );
}
