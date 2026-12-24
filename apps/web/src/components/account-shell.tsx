'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { workspaceById, navActive } from '@/lib/workspaces';

export function AccountShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nav = workspaceById('customer').nav;

  return (
    <div>
      <p className="text-sm uppercase tracking-[0.2em] text-accent">Account</p>
      <nav aria-label="Account" className="mt-4 flex flex-wrap gap-2">
        {nav.map((item) => {
          const active = navActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2.5 text-sm no-underline ${
                active ? 'border-accent bg-accent/15' : 'border-ink/15 hover:border-accent'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-8">{children}</div>
    </div>
  );
}
