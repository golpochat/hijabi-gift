'use client';

import { useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { DataTable, JobCard, Modal, PrimaryButton, SecondaryButton, Td } from '@/components/dashboard-ui';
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
      <DataTable
        headers={['Request', 'What happens', 'Action']}
        cards={
          <>
            <JobCard
              title="Export my data"
              meta="Download a JSON copy of this account, addresses, wishlist, and orders."
              actions={
                <SecondaryButton type="button" disabled={busy === 'export'} onClick={() => void exportData()}>
                  {busy === 'export' ? 'Exporting…' : 'Export'}
                </SecondaryButton>
              }
            />
            <JobCard
              title="Delete account"
              meta="Removes sign-in, wishlist, and addresses. Orders stay on file where Irish law requires."
              actions={
                <SecondaryButton type="button" disabled={busy === 'delete'} onClick={() => setConfirmDelete(true)}>
                  Delete
                </SecondaryButton>
              }
            />
          </>
        }
      >
        <tr className="hover:bg-ink/5">
          <Td>Export my data</Td>
          <Td muted>Download a JSON copy of this account, addresses, wishlist, and orders.</Td>
          <Td nowrap>
            <SecondaryButton type="button" disabled={busy === 'export'} onClick={() => void exportData()}>
              {busy === 'export' ? 'Exporting…' : 'Export'}
            </SecondaryButton>
          </Td>
        </tr>
        <tr className="hover:bg-ink/5">
          <Td>Delete account</Td>
          <Td muted>Removes sign-in, wishlist, and addresses. Orders stay on file where Irish law requires.</Td>
          <Td nowrap>
            <SecondaryButton type="button" disabled={busy === 'delete'} onClick={() => setConfirmDelete(true)}>
              Delete
            </SecondaryButton>
          </Td>
        </tr>
      </DataTable>
      {confirmDelete ? (
        <Modal title="Delete this account?" onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-ink/70">
            Orders stay on file where Irish law requires. Wishlist, addresses, and sign-in will be removed.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <PrimaryButton
              type="button"
              disabled={busy === 'delete'}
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
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setConfirmDelete(false)}>
              Keep account
            </SecondaryButton>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
