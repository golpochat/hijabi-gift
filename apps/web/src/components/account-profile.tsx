'use client';

import { FormEvent, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { fetchAuthed } from '@/lib/auth-fetch';
import { PageHeader } from '@/components/page-header';
import {
  DataTable,
  Field,
  JobCard,
  Modal,
  PrimaryButton,
  SecondaryButton,
  Td,
  Toggle,
  fieldClass,
} from '@/components/dashboard-ui';
import { PasswordField } from '@/components/password-field';
import { useSession, refreshSession } from '@/components/session-provider';
import { PASSWORD_MIN_LENGTH } from '@hijabigift/config';

export function AccountProfile({ audience }: { audience: 'customer' | 'console' }) {
  const { me } = useSession();
  const [editing, setEditing] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');

  if (!me) return null;

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      name: String(form.get('name') || ''),
      phone: String(form.get('phone') || '').trim() || null,
    };
    if (audience === 'customer') {
      body.marketingOptIn = form.get('marketingOptIn') === 'on';
      body.whatsappOptIn = form.get('whatsappOptIn') === 'on';
    }
    const res = await fetchAuthed(`${API}/account/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not save your profile.'));
      return;
    }
    setEditing(false);
    setNotice('Saved.');
    await refreshSession();
  }

  async function savePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const res = await fetchAuthed(`${API}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: String(form.get('currentPassword') || ''),
        password: String(form.get('password') || ''),
        confirmPassword: String(form.get('confirmPassword') || ''),
      }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not change the password.'));
      return;
    }
    setPasswordOpen(false);
    setNotice('Password updated.');
    await refreshSession();
  }

  async function saveEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') || '').trim();
    const res = await fetchAuthed(`${API}/auth/change-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: String(form.get('password') || ''),
      }),
    });
    const payload = (await res.json().catch(() => null)) as { pendingEmail?: string } | null;
    setBusy(false);
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not start the email change.'));
      return;
    }
    setEmailOpen(false);
    setPendingEmail(payload?.pendingEmail ?? email);
    setNotice(`Check ${payload?.pendingEmail ?? email} to confirm the new email. The current email stays until then.`);
  }

  return (
    <div>
      <PageHeader
        title="Profile"
        description="Name, phone, email, and password for this account."
        actions={
          audience === 'customer' ? (
            <button
              type="button"
              className="min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm text-cream"
              onClick={() => {
                setError('');
                setNotice('');
                setEditing(true);
              }}
            >
              Edit profile
            </button>
          ) : (
            <PrimaryButton
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setEditing(true);
              }}
            >
              Edit profile
            </PrimaryButton>
          )
        }
      />
      {notice ? (
        <p className="mb-4 text-sm text-ink/80" role="status">
          {notice}
        </p>
      ) : null}
      {audience === 'customer' ? (
        <dl className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <dt className="text-xs uppercase tracking-wider text-ink/70">Name</dt>
            <dd className="mt-2">{me.name}</dd>
          </div>
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <dt className="text-xs uppercase tracking-wider text-ink/70">Email</dt>
            <dd className="mt-2">
              {me.email}
              {pendingEmail ? <span className="mt-1 block text-xs text-ink/70">Waiting to confirm {pendingEmail}.</span> : null}
            </dd>
          </div>
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <dt className="text-xs uppercase tracking-wider text-ink/70">Phone</dt>
            <dd className="mt-2">{me.phone?.trim() ? me.phone : '—'}</dd>
          </div>
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <dt className="text-xs uppercase tracking-wider text-ink/70">Email updates</dt>
            <dd className="mt-2">{me.marketingOptIn ? 'On' : 'Off'}</dd>
          </div>
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            <dt className="text-xs uppercase tracking-wider text-ink/70">WhatsApp</dt>
            <dd className="mt-2">{me.whatsappOptIn ? 'On' : 'Off'}</dd>
          </div>
        </dl>
      ) : (
        <DataTable
          headers={['Field', 'Value']}
          cards={
            <>
              <JobCard title="Name" meta={me.name} />
              <JobCard title="Email" meta={me.email}>
                {pendingEmail ? <p className="mt-2 text-xs text-ink/45">Waiting to confirm {pendingEmail}.</p> : null}
              </JobCard>
              <JobCard title="Phone" meta={me.phone?.trim() ? me.phone : '—'} />
            </>
          }
        >
          <tr className="hover:bg-ink/5">
            <Td muted>Name</Td>
            <Td>{me.name}</Td>
          </tr>
          <tr className="hover:bg-ink/5">
            <Td muted>Email</Td>
            <Td>
              {me.email}
              {pendingEmail ? <span className="mt-1 block text-xs text-ink/45">Waiting to confirm {pendingEmail}.</span> : null}
            </Td>
          </tr>
          <tr className="hover:bg-ink/5">
            <Td muted>Phone</Td>
            <Td>{me.phone?.trim() ? me.phone : '—'}</Td>
          </tr>
        </DataTable>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {audience === 'customer' ? (
          <>
            <button
              type="button"
              className="min-h-11 rounded-full border border-ink/15 px-5 py-2.5 text-sm"
              onClick={() => {
                setError('');
                setNotice('');
                setEmailOpen(true);
              }}
            >
              Change email
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-ink/15 px-5 py-2.5 text-sm"
              onClick={() => {
                setError('');
                setNotice('');
                setPasswordOpen(true);
              }}
            >
              Change password
            </button>
          </>
        ) : (
          <>
            <SecondaryButton
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setEmailOpen(true);
              }}
            >
              Change email
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setPasswordOpen(true);
              }}
            >
              Change password
            </SecondaryButton>
          </>
        )}
      </div>
      {editing ? (
        <Modal title="Edit profile" onClose={() => setEditing(false)}>
          {error ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          <ProfileEditor
            audience={audience}
            name={me.name}
            phone={me.phone ?? ''}
            marketingOptIn={Boolean(me.marketingOptIn)}
            whatsappOptIn={Boolean(me.whatsappOptIn)}
            busy={busy}
            onSubmit={(e) => void saveProfile(e)}
            onCancel={() => setEditing(false)}
          />
        </Modal>
      ) : null}
      {emailOpen ? (
        <Modal title="Change email" onClose={() => setEmailOpen(false)}>
          {error ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          <EmailEditor currentEmail={me.email} busy={busy} onSubmit={(e) => void saveEmail(e)} onCancel={() => setEmailOpen(false)} />
        </Modal>
      ) : null}
      {passwordOpen ? (
        <Modal title="Change password" onClose={() => setPasswordOpen(false)}>
          {error ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          <PasswordEditor busy={busy} onSubmit={(e) => void savePassword(e)} onCancel={() => setPasswordOpen(false)} />
        </Modal>
      ) : null}
    </div>
  );
}

function ProfileEditor({
  audience,
  name,
  phone,
  marketingOptIn,
  whatsappOptIn,
  busy,
  onSubmit,
  onCancel,
}: {
  audience: 'customer' | 'console';
  name: string;
  phone: string;
  marketingOptIn: boolean;
  whatsappOptIn: boolean;
  busy: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const [emailOpt, setEmailOpt] = useState(marketingOptIn);
  const [waOpt, setWaOpt] = useState(whatsappOptIn);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Name">
        <input name="name" defaultValue={name} className={fieldClass} required />
      </Field>
      <Field label="Phone">
        <input name="phone" defaultValue={phone} className={fieldClass} />
      </Field>
      {audience === 'customer' ? (
        <>
          <Toggle name="marketingOptIn" checked={emailOpt} onChange={setEmailOpt} label="Email me about edits and restocks" />
          <Toggle name="whatsappOptIn" checked={waOpt} onChange={setWaOpt} label="WhatsApp order updates and the shop bot" />
        </>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save profile'}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onCancel}>
          Cancel
        </SecondaryButton>
      </div>
    </form>
  );
}

function EmailEditor({
  currentEmail,
  busy,
  onSubmit,
  onCancel,
}: {
  currentEmail: string;
  busy: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const [password, setPassword] = useState('');
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Current email">
        <input value={currentEmail} className={fieldClass} disabled />
      </Field>
      <Field label="New email" hint="Must be unused. We will send a confirmation link before the account email changes.">
        <input name="email" type="email" className={fieldClass} required autoComplete="email" />
      </Field>
      <PasswordField
        name="password"
        label="Current password"
        autoComplete="current-password"
        value={password}
        onChange={setPassword}
      />
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send confirmation'}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onCancel}>
          Cancel
        </SecondaryButton>
      </div>
    </form>
  );
}

function PasswordEditor({
  busy,
  onSubmit,
  onCancel,
}: {
  busy: boolean;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PasswordField
        name="currentPassword"
        label="Current password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={setCurrentPassword}
      />
      <PasswordField
        name="password"
        label="New password"
        autoComplete="new-password"
        value={password}
        onChange={setPassword}
        showRules
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={setConfirmPassword}
      />
      <p className="text-xs text-ink/45">Use at least {PASSWORD_MIN_LENGTH} characters.</p>
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Update password'}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onCancel}>
          Cancel
        </SecondaryButton>
      </div>
    </form>
  );
}
