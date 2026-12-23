'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { PASSWORD_MIN_LENGTH } from '@hijabigift/config';
import { API, apiErrorMessage } from '@/lib/api';
import { homePath, type Me } from '@/lib/rbac';
import { fieldClass } from '@/components/dashboard-ui';
import { PasswordField } from '@/components/password-field';

type InvitePreview = {
  name: string;
  email: string;
  roleName: string;
};

const labelClass = 'mb-1.5 block text-sm text-ink/70';

export function InviteAccept() {
  const [token, setToken] = useState('');
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get('token') ?? '';
    setToken(next);
    if (!next) {
      setError('This invitation link is invalid or has expired.');
      setChecking(false);
      return;
    }
    void (async () => {
      const res = await fetch(`${API}/auth/invite/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: next }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(apiErrorMessage(payload, 'This invitation link is invalid or has expired.'));
        setChecking(false);
        return;
      }
      setPreview(payload as InvitePreview);
      setChecking(false);
    })();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!consent) {
      setError('Confirm that you agree to the privacy notice.');
      return;
    }
    setBusy(true);
    const res = await fetch(`${API}/auth/invite/accept`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password, confirmPassword, gdprConsent: true }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setBusy(false);
      setError(apiErrorMessage(payload, 'Could not accept this invitation.'));
      return;
    }
    const meRes = await fetch(`${API}/account/me`, { credentials: 'include' });
    if (!meRes.ok) {
      setBusy(false);
      setError('Account created. Sign in to continue.');
      return;
    }
    const me = (await meRes.json()) as Me;
    window.location.replace(homePath(me));
  }

  if (checking) {
    return (
      <p className="text-sm text-ink/70" aria-busy="true">
        Loading…
      </p>
    );
  }

  if (!preview) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-3xl">Invitation</h1>
        <p className="text-sm text-red-700" role="alert">
          {error || 'This invitation link is invalid or has expired.'}
        </p>
        <Link href="/auth/login" className="text-sm text-accent no-underline">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4" aria-busy={busy}>
      <div>
        <h1 className="font-serif text-3xl">Join as {preview.roleName}</h1>
        <p className="mt-2 text-sm text-ink/70">
          Choose a password for {preview.email}. After this, the shop will ask you to set up an authenticator.
        </p>
      </div>
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <label className="block">
        <span className={labelClass}>Name</span>
        <input value={preview.name} readOnly className={fieldClass} />
      </label>
      <label className="block">
        <span className={labelClass}>Email</span>
        <input value={preview.email} readOnly className={fieldClass} />
      </label>
      <PasswordField value={password} onChange={setPassword} autoComplete="new-password" showRules />
      <PasswordField
        name="confirmPassword"
        label="Confirm password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
      />
      <label className="flex items-start gap-2 text-sm text-ink/70">
        <input
          type="checkbox"
          className="mt-1 accent-ink"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          I agree to the{' '}
          <Link href="/legal/privacy" className="text-accent no-underline">
            privacy notice
          </Link>
          .
        </span>
      </label>
      <button
        type="submit"
        disabled={busy}
        className="min-h-11 w-full rounded-full bg-primary px-5 py-2.5 text-sm text-cream disabled:opacity-50"
      >
        {busy ? 'Saving…' : 'Create account'}
      </button>
    </form>
  );
}
