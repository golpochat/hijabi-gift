'use client';

import { useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Modal } from '@/components/dashboard-ui';
import { useSession } from '@/components/session-provider';

export default function UserPrivacy() {
  const { logout } = useSession();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function exportData() {
    setError('');
    setNotice('');
    setBusy('export');
    const res = await fetch(`${API}/account/gdpr-export`, { credentials: 'include' });
    const data = await res.json().catch(() => null);
    setBusy('');
    if (!res.ok) {
      setError(apiErrorMessage(data, 'Could not export your data.'));
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hijabi-gift-data.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Export downloaded.');
  }

  return (
    <div>
      <PageHeader
        title="Privacy"
        description="Export a copy of your data, or delete the account. Order records are kept where Irish law requires."
      />
      {error ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 text-sm text-ink/80" role="status">
          {notice}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <h2 className="font-serif text-2xl">Export my data</h2>
          <p className="mt-2 text-sm text-ink/70">Download a JSON copy of this account, addresses, wishlist, and orders.</p>
          <button
            type="button"
            disabled={busy === 'export'}
            onClick={() => void exportData()}
            className="mt-5 min-h-11 rounded-full border border-ink/15 px-5 py-2.5 text-sm disabled:opacity-50"
          >
            {busy === 'export' ? 'Exporting…' : 'Export'}
          </button>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <h2 className="font-serif text-2xl">Delete account</h2>
          <p className="mt-2 text-sm text-ink/70">Removes sign-in, wishlist, and addresses. Orders stay on file where Irish law requires.</p>
          <button
            type="button"
            disabled={busy === 'delete'}
            onClick={() => setConfirmDelete(true)}
            className="mt-5 min-h-11 rounded-full border border-ink/15 px-5 py-2.5 text-sm disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </div>
      {confirmDelete ? (
        <Modal title="Delete this account?" onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-ink/70">
            Orders stay on file where Irish law requires. Wishlist, addresses, and sign-in will be removed.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy === 'delete'}
              className="min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm text-cream disabled:opacity-50"
              onClick={async () => {
                setError('');
                setNotice('');
                setBusy('delete');
                const res = await fetch(`${API}/account/gdpr-delete`, { method: 'POST', credentials: 'include' });
                const payload = await res.json().catch(() => null);
                setBusy('');
                if (!res.ok) {
                  setConfirmDelete(false);
                  setError(apiErrorMessage(payload, 'Could not delete this account.'));
                  return;
                }
                setNotice('Account deleted.');
                await logout();
              }}
            >
              {busy === 'delete' ? 'Deleting…' : 'Delete account'}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-ink/15 px-5 py-2.5 text-sm"
              onClick={() => setConfirmDelete(false)}
            >
              Keep account
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
