import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Sign in', 'Sign in or create a Hijabi Gift account to track orders and save addresses.');

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
