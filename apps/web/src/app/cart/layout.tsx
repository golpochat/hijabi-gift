import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Cart', 'Your reserved Hijabi Gift bag. Stock is held for a short window while you check out.');

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children;
}
