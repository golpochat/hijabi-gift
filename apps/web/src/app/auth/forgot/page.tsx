import { AuthForm } from '@/components/auth-form';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Reset password', 'Request a Hijabi Gift password reset link.');

export default function ForgotPage() {
  return <AuthForm page="forgot" />;
}
