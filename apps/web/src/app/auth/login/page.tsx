import { AuthForm } from '@/components/auth-form';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta(
  'Sign in',
  'Sign in to Hijabi Gift to track orders, save addresses, or open a work console.',
);

export default function LoginPage() {
  return <AuthForm page="login" />;
}
