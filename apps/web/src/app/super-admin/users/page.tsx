'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { PermissionGate } from '@/components/permission-gate';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { AccessTabs } from '@/components/access-tabs';
import {
  DataTable,
  Field,
  FilterTabs,
  JobCard,
  Modal,
  PrimaryButton,
  SecondaryButton,
  Td,
  fieldClass,
  IconButton,
  RowActions,
  Select,
} from '@/components/dashboard-ui';
import { API, apiErrorMessage } from '@/lib/api';

type Role = {
  id: string;
  slug: string;
  name: string;
  system?: boolean;
  permissions?: { permission: { key: string } }[];
};
type Perm = { key: string; name: string; group: string };
type Person = {
  id: string;
  email: string;
  name: string;
  mfaEnabled?: boolean;
  emailVerified?: boolean;
  memberships: { role: Role }[];
};
type Invite = {
  id: string;
  email: string;
  name: string;
  roleSlug: string;
  roleName: string;
  expiresAt: string;
  expired: boolean;
};

export default function SuperAdminUsers() {
  const [people, setPeople] = useState<Person[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [perms, setPerms] = useState<Perm[]>([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editing, setEditing] = useState<Person | null>(null);
  const [inviting, setInviting] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('admin');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [inviteNote, setInviteNote] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function reload() {
    setLoading(true);
    Promise.all([
      fetch(`${API}/rbac/users`, { credentials: 'include' }),
      fetch(`${API}/rbac/invites`, { credentials: 'include' }),
      fetch(`${API}/rbac/roles`, { credentials: 'include' }),
      fetch(`${API}/rbac/permissions`, { credentials: 'include' }),
    ])
      .then(async ([usersRes, invitesRes, rolesRes, permsRes]) => {
        if (!usersRes.ok || !invitesRes.ok || !rolesRes.ok || !permsRes.ok) {
          setLoadError('Could not load people');
          return;
        }
        const u = (await usersRes.json()) as Person[];
        const i = (await invitesRes.json()) as Invite[];
        const r = (await rolesRes.json()) as Role[];
        const p = (await permsRes.json()) as Perm[];
        setPeople(Array.isArray(u) ? u : []);
        setInvites(Array.isArray(i) ? i : []);
        setRoles(Array.isArray(r) ? r : []);
        setPerms(Array.isArray(p) ? p : []);
        setLoadError('');
      })
      .catch(() => setLoadError('Could not load people'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    reload();
    const slug = new URLSearchParams(window.location.search).get('role');
    if (slug) setRoleFilter(slug);
  }, []);

  function changeRoleFilter(id: string) {
    setRoleFilter(id);
    const url = new URL(window.location.href);
    if (id === 'all') url.searchParams.delete('role');
    else url.searchParams.set('role', id);
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((p) => {
      if (roleFilter !== 'all' && !p.memberships.some((m) => m.role.slug === roleFilter)) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
    });
  }, [people, query, roleFilter]);

  const effective = useMemo(() => {
    const keys = new Set<string>();
    const chosen = roles.filter((role) => selected.has(role.id));
    if (!chosen.length) keys.add('dashboard.customer');
    for (const role of chosen) {
      for (const grant of role.permissions ?? []) keys.add(grant.permission.key);
    }
    if (keys.has('*')) return perms;
    return perms.filter((perm) => keys.has(perm.key));
  }, [roles, selected, perms]);

  function openEdit(person: Person) {
    setError('');
    setEditing(person);
    setSelected(new Set(person.memberships.map((m) => m.role.id)));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    const res = await fetch(`${API}/rbac/users/${editing.id}/roles`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roleIds: [...selected] }),
    });
    const payload = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not update roles.'));
      return;
    }
    setEditing(null);
    reload();
  }

  function openInvite() {
    setInviteError('');
    setInviteNote('');
    setInviteName('');
    setInviteEmail('');
    setInviteRole('admin');
    setInviting(true);
  }

  async function sendInvite(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setInviteError('');
    const res = await fetch(`${API}/rbac/invites`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: inviteName, email: inviteEmail, roleSlug: inviteRole }),
    });
    const payload = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok) {
      setInviteError(apiErrorMessage(payload, 'Could not send the invitation.'));
      return;
    }
    const sent = payload as { emailSent?: boolean; email?: string };
    setInviting(false);
    setInviteNote(
      sent.emailSent === false
        ? `Invitation saved for ${sent.email ?? inviteEmail}, but the email did not send. Use Resend.`
        : `Invitation sent to ${sent.email ?? inviteEmail}.`,
    );
    reload();
  }

  async function resendInvite(id: string) {
    setInviteNote('');
    const res = await fetch(`${API}/rbac/invites/${id}/resend`, { method: 'POST', credentials: 'include' });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setLoadError(apiErrorMessage(payload, 'Could not resend the invitation.'));
      return;
    }
    setInviteNote('Invitation sent again.');
    reload();
  }

  async function revokeInvite(id: string) {
    setInviteNote('');
    const res = await fetch(`${API}/rbac/invites/${id}/revoke`, { method: 'POST', credentials: 'include' });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setLoadError(apiErrorMessage(payload, 'Could not revoke the invitation.'));
      return;
    }
    reload();
  }

  const roleTabs = [{ id: 'all', label: 'All' }, ...roles.map((role) => ({ id: role.slug, label: role.name }))];

  return (
    <PermissionGate allow="rbac.users.assign">
      <div>
        <PageHeader
          title="Access"
          description="Invite Admin and Staff by email. Customer accounts appear after they register. Permissions are the union of every role a person holds."
          actions={
            <PrimaryButton type="button" onClick={openInvite}>
              Invite
            </PrimaryButton>
          }
        />
        <AccessTabs current="/super-admin/users" />
        {inviteNote ? <p className="mb-4 text-sm text-ink/70">{inviteNote}</p> : null}
        {invites.length ? (
          <div className="mb-6">
            <h2 className="mb-3 text-sm font-medium">Pending invitations</h2>
            <DataTable
              headers={['Person', 'Role', 'Expires', 'Action']}
              cards={invites.map((invite) => (
                <JobCard
                  key={invite.id}
                  title={invite.name}
                  meta={`${invite.email} · ${invite.roleName}${invite.expired ? ' · expired' : ''}`}
                  actions={
                    <RowActions>
                      <IconButton label="Resend invitation" icon="mail" onClick={() => void resendInvite(invite.id)} />
                      <IconButton label="Revoke invitation" icon="trash" tone="danger" onClick={() => void revokeInvite(invite.id)} />
                    </RowActions>
                  }
                />
              ))}
            >
              {invites.map((invite) => (
                <tr key={invite.id} className="hover:bg-ink/[0.02]">
                  <Td>
                    <span className="block font-medium">{invite.name}</span>
                    <span className="text-ink/55">{invite.email}</span>
                  </Td>
                  <Td>{invite.roleName}</Td>
                  <Td muted>{invite.expired ? 'Expired' : new Date(invite.expiresAt).toLocaleDateString('en-IE')}</Td>
                  <Td nowrap>
                    <RowActions>
                      <IconButton label="Resend invitation" icon="mail" onClick={() => void resendInvite(invite.id)} />
                      <IconButton label="Revoke invitation" icon="trash" tone="danger" onClick={() => void revokeInvite(invite.id)} />
                    </RowActions>
                  </Td>
                </tr>
              ))}
            </DataTable>
          </div>
        ) : null}
        <div className="mb-4 max-w-sm">
          <Field label="Find a person">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or email"
              className={fieldClass}
              autoComplete="off"
            />
          </Field>
        </div>
        <div className="mb-4">
          <FilterTabs ariaLabel="Roles" items={roleTabs} current={roleFilter} onChange={changeRoleFilter} />
        </div>
        <ConsoleSection
          loading={loading}
          error={loadError}
          onRetry={reload}
          empty={visible.length === 0}
          emptyTitle="No people"
          emptyBody="Invite an Admin or Staff member. Customer accounts appear here after they register."
        >
          <DataTable
            headers={['Person', 'Roles', 'MFA', 'Action']}
            cards={visible.map((p) => (
              <JobCard
                key={p.id}
                title={p.name}
                meta={`${p.email} · ${p.memberships.map((m) => m.role.name).join(', ') || 'Customer'}${p.mfaEnabled ? ' · MFA' : ''}`}
                actions={
                  <RowActions>
                    <IconButton label="Edit roles" icon="edit" onClick={() => openEdit(p)} />
                  </RowActions>
                }
              />
            ))}
          >
            {visible.map((p) => (
              <tr key={p.id} className="hover:bg-ink/[0.02]">
                <Td>
                  <span className="block font-medium">{p.name}</span>
                  <span className="text-ink/55">{p.email}</span>
                </Td>
                <Td>{p.memberships.map((m) => m.role.name).join(', ') || 'Customer'}</Td>
                <Td muted>{p.mfaEnabled ? 'On' : 'Off'}</Td>
                <Td nowrap>
                  <RowActions>
                    <IconButton label="Edit roles" icon="edit" onClick={() => openEdit(p)} />
                  </RowActions>
                </Td>
              </tr>
            ))}
          </DataTable>
        </ConsoleSection>
        {inviting ? (
          <Modal title="Invite a person" onClose={() => setInviting(false)}>
            <form onSubmit={(e) => void sendInvite(e)} className="space-y-4">
              {inviteError ? (
                <p className="text-sm text-red-700" role="alert">
                  {inviteError}
                </p>
              ) : null}
              <Field label="Name">
                <input
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className={fieldClass}
                  autoComplete="name"
                  required
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className={fieldClass}
                  autoComplete="email"
                  required
                />
              </Field>
              <Field label="Role">
                <Select
                  value={inviteRole}
                  onChange={setInviteRole}
                  className={fieldClass}
                  options={[
                    { value: 'admin', label: 'Admin' },
                    { value: 'staff', label: 'Staff' },
                  ]}
                />
              </Field>
              <p className="text-xs text-ink/50">
                We will email a branded Hijabi Gift invitation. The link expires in 7 days.
              </p>
              <div className="flex gap-2">
                <PrimaryButton type="submit" disabled={saving}>
                  {saving ? 'Sending…' : 'Send invitation'}
                </PrimaryButton>
                <SecondaryButton type="button" onClick={() => setInviting(false)}>
                  Cancel
                </SecondaryButton>
              </div>
            </form>
          </Modal>
        ) : null}
        {editing ? (
          <Modal title={`Roles for ${editing.name}`} onClose={() => setEditing(null)}>
            <form onSubmit={(e) => void save(e)} className="space-y-4">
              {error ? (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              ) : null}
              <ul className="max-h-56 space-y-2 overflow-y-auto text-sm">
                {roles.map((role) => (
                  <li key={role.id}>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="accent-ink"
                        checked={selected.has(role.id)}
                        onChange={() => {
                          const next = new Set(selected);
                          if (next.has(role.id)) next.delete(role.id);
                          else next.add(role.id);
                          setSelected(next);
                        }}
                      />
                      <span>
                        {role.name}
                        {role.system ? <span className="text-ink/45"> · system</span> : null}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div>
                <p className="text-xs uppercase tracking-wider text-ink/50">Effective permissions</p>
                <p className="mt-1 text-xs text-ink/55">
                  {effective.length ? effective.map((perm) => perm.name).join(' · ') : 'Customer account only'}
                </p>
              </div>
              <p className="text-xs text-ink/50">If none are selected, the person keeps the Customer role.</p>
              <div className="flex gap-2">
                <PrimaryButton type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save'}
                </PrimaryButton>
                <SecondaryButton type="button" onClick={() => setEditing(null)}>
                  Cancel
                </SecondaryButton>
              </div>
            </form>
          </Modal>
        ) : null}
      </div>
    </PermissionGate>
  );
}
