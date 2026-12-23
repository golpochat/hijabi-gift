'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { mfaSetupPath } from '@hijabigift/utils';
import { useSession } from '@/components/session-provider';
import type { WorkspaceId } from '@/lib/workspaces';

function dismissKey(userId: string) {
  return `mf_mfa_banner_${userId}`;
}

export function MfaReminder({ workspace }: { workspace: WorkspaceId }) {
  const { me } = useSession();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (!me?.id || me.mfaEnabled || me.mfaRequired || workspace === 'customer') {
      setHidden(true);
      return;
    }
    try {
      setHidden(localStorage.getItem(dismissKey(me.id)) === '1');
    } catch {
      setHidden(false);
    }
  }, [me?.id, me?.mfaEnabled, workspace]);

  if (!me || me.mfaEnabled || me.mfaRequired || workspace === 'customer' || hidden) return null;

  const setup = mfaSetupPath(me.permissions);

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/15 bg-white p-4 print:hidden" role="status">
      <p className="min-w-0 flex-1 text-sm text-ink/80">
        Protect this account with an authenticator. You can keep working, and set it up when you are ready.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          href={setup}
          className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2.5 text-sm text-cream no-underline hover:bg-primary/90"
        >
          Set up authenticator
        </Link>
        <button
          type="button"
          className="min-h-11 rounded-lg border border-ink/15 px-3 py-2.5 text-sm hover:border-ink/40"
          onClick={() => {
            try {
              localStorage.setItem(dismissKey(me.id), '1');
            } catch {
              /* ignore */
            }
            setHidden(true);
          }}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
