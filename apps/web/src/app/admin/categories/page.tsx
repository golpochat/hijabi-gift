'use client';

import { FormEvent, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import {
  DataTable,
  Field,
  IconButton,
  JobCard,
  Modal,
  PrimaryButton,
  RowActions,
  SecondaryButton,
  Td,
  fieldClass,
} from '@/components/dashboard-ui';
import { hasPerm } from '@/lib/rbac';
import { useSession } from '@/components/session-provider';

type CategoryRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
  _count?: { products: number };
};

export default function AdminCategories() {
  const { me } = useSession();
  const canWrite = hasPerm(me, 'catalog.write');
  const { data, error, loading, reload } = useConsoleQuery<CategoryRow[]>(
    '/admin/categories',
    'Could not load categories',
  );
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = data ?? [];

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch(`${API}/admin/categories`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadFromForm(form)),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not add this category.'));
      return;
    }
    setCreating(false);
    reload();
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    setFormError('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch(`${API}/admin/categories/${editing.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadFromForm(form)),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not update this category.'));
      return;
    }
    setEditing(null);
    reload();
  }

  async function remove(row: CategoryRow) {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    setFormError('');
    const res = await fetch(`${API}/admin/categories/${row.id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not delete this category.'));
      return;
    }
    reload();
  }

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Shop filters, size charts, and product defaults follow these names. Each category name must be unique."
        actions={
          canWrite ? (
            <PrimaryButton
              type="button"
              onClick={() => {
                setFormError('');
                setCreating(true);
              }}
            >
              Add category
            </PrimaryButton>
          ) : null
        }
      />
      {formError ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {formError}
        </p>
      ) : null}
      <ConsoleSection
        loading={loading}
        error={error}
        onRetry={reload}
        empty={rows.length === 0}
        emptyTitle="No categories"
        emptyBody="Add Hijabs, Abayas, or a new house category before listing styles."
      >
        <DataTable
          headers={['Name', 'Styles', 'Action']}
          cards={rows.map((row) => (
            <JobCard
              key={row.id}
              title={row.name}
              meta={`${row._count?.products ?? 0} styles · /${row.slug}`}
              actions={
                canWrite ? (
                  <RowActions>
                    <IconButton
                      label="Edit category"
                      icon="edit"
                      onClick={() => {
                        setFormError('');
                        setEditing(row);
                      }}
                    />
                    <IconButton label="Delete category" icon="trash" tone="danger" onClick={() => void remove(row)} />
                  </RowActions>
                ) : null
              }
            />
          ))}
        >
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-ink/5">
              <Td>
                {row.name}
                <span className="mt-1 block font-mono text-xs text-ink/45">/{row.slug}</span>
              </Td>
              <Td muted>{row._count?.products ?? 0}</Td>
              <Td nowrap>
                {canWrite ? (
                  <RowActions>
                    <IconButton
                      label="Edit category"
                      icon="edit"
                      onClick={() => {
                        setFormError('');
                        setEditing(row);
                      }}
                    />
                    <IconButton label="Delete category" icon="trash" tone="danger" onClick={() => void remove(row)} />
                  </RowActions>
                ) : null}
              </Td>
            </tr>
          ))}
        </DataTable>
      </ConsoleSection>
      {creating ? (
        <Modal title="Add category" onClose={() => setCreating(false)}>
          <form className="space-y-4" onSubmit={(e) => void create(e)}>
            {formError ? (
              <p className="text-sm text-red-700" role="alert">
                {formError}
              </p>
            ) : null}
            <CategoryFields />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setCreating(false)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={busy}>
                Save
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      ) : null}
      {editing ? (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form className="space-y-4" onSubmit={(e) => void save(e)}>
            {formError ? (
              <p className="text-sm text-red-700" role="alert">
                {formError}
              </p>
            ) : null}
            <CategoryFields row={editing} />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setEditing(null)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={busy}>
                Save
              </PrimaryButton>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function CategoryFields({ row }: { row?: CategoryRow }) {
  return (
    <>
      <Field label="Name" hint="Must be unique. Hijabs and hijabs count as the same name.">
        <input className={fieldClass} name="name" defaultValue={row?.name} required minLength={2} maxLength={80} />
      </Field>
      <Field label="Slug" hint="Leave blank on create to build it from the name.">
        <input className={fieldClass} name="slug" defaultValue={row?.slug} placeholder="jilbabs" />
      </Field>
      <Field label="Description">
        <textarea className={fieldClass} name="description" rows={3} defaultValue={row?.description ?? ''} />
      </Field>
      <Field label="Sort order">
        <input className={fieldClass} name="sortOrder" type="number" min={0} max={999} defaultValue={row?.sortOrder ?? 0} />
      </Field>
    </>
  );
}

function payloadFromForm(form: FormData) {
  const slug = String(form.get('slug') || '').trim();
  const description = String(form.get('description') || '').trim();
  return {
    name: form.get('name'),
    ...(slug ? { slug } : {}),
    description: description || null,
    sortOrder: Number(form.get('sortOrder') || 0),
  };
}
