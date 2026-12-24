'use client';

import { usePathname } from 'next/navigation';
import { Footer, Header } from '@/components/shell';
import { CookieBanner } from '@/components/cookie-banner';
import { AnalyticsScripts } from '@/components/analytics-scripts';
import { CartBoot, hideCartDock, MiniCart } from '@/components/mini-cart';
import { canShop, isAuthPath, isWorkspacePath } from '@/lib/rbac';
import { SkipLink } from '@/components/skip-link';
import { useSession } from '@/components/session-provider';

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { me } = useSession();
  if (isWorkspacePath(pathname)) {
    return <>{children}</>;
  }
  const auth = isAuthPath(pathname);
  const dockPad = !auth && canShop(me) && !hideCartDock(pathname);
  return (
    <div data-theme="storefront" className="flex min-h-dvh flex-col bg-surface">
      <SkipLink />
      <CartBoot />
      <Header />
      <main
        id="main-content"
        className={
          auth
            ? 'flex w-full flex-1 flex-col items-center justify-center px-4 py-8 sm:py-12'
            : `mx-auto w-full max-w-6xl flex-1 px-4 py-8 ${dockPad ? 'md:pr-28' : ''}`
        }
      >
        {children}
      </main>
      <Footer />
      <MiniCart />
      <CookieBanner />
      <AnalyticsScripts />
    </div>
  );
}
