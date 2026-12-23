import { InviteAccept } from '@/components/invite-accept';
import { pageMeta } from '@/lib/page-meta';

export const metadata = pageMeta('Invitation', 'Accept a Hijabi Gift Admin or Staff invitation.');

export default function InvitePage() {
  return <InviteAccept />;
}
