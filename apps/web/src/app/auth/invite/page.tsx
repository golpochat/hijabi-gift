import { InviteAccept } from '@/components/invite-accept';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Invitation', 'Accept a Hijabi Gift Admin or Staff invitation.');

export default function InvitePage() {
  return <InviteAccept />;
}
