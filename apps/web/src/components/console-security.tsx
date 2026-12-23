'use client';

import { PageHeader } from '@/components/page-header';
import { MfaPanel } from '@/components/mfa-panel';
import { useSession } from '@/components/session-provider';

export function ConsoleSecurity() {
  const { me } = useSession();
  if (!me) return null;

  return (
    <div>
      <PageHeader
        title="Security"
        description="Optional authenticator for this account. If you turn it on, later sign-ins ask for a code."
      />
      {me.mfaRequired && !me.mfaEnabled ? (
        <p className="mb-4 rounded-2xl border border-ink/15 bg-white p-4 text-sm" role="status">
          This workspace needs an authenticator. Turn it on below.
        </p>
      ) : !me.mfaEnabled ? (
        <p className="mb-4 rounded-2xl border border-ink/15 bg-white p-4 text-sm" role="status">
          An authenticator is recommended for shop accounts. It stays off until you set it up.
        </p>
      ) : null}
      <MfaPanel enabled={Boolean(me.mfaEnabled)} locked={Boolean(me.mfaLocked)} />
    </div>
  );
}
