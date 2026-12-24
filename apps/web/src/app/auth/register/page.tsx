import { AuthForm } from '@/components/auth-form';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta(
  'Create account',
  'Create a Hijabi Gift account to track orders and save addresses.',
);

export default function RegisterPage() {
  return <AuthForm page="register" />;
}
