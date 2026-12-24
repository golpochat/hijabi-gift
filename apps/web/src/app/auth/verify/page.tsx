import { AuthForm } from '@/components/auth-form';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Verify email', 'Confirm your Hijabi Gift email address.');

export default function VerifyPage() {
  return <AuthForm page="verify" />;
}
