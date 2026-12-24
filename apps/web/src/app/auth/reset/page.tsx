import { AuthForm } from '@/components/auth-form';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Choose a new password', 'Set a new password for your Hijabi Gift account.');

export default function ResetPage() {
  return <AuthForm page="reset" />;
}
