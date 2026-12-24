import { WorkspaceGate } from '@/components/permission-gate';
import { DashboardShell } from '@/components/dashboard-shell';
import { privateMeta } from '@/lib/page-meta';
import { TILL_MANIFEST_PATH } from '@/lib/pwa-manifest';

export const metadata = {
  ...privateMeta('Admin', 'Merchandising, customers, supply, and marketing for Hijabi Gift.'),
  manifest: TILL_MANIFEST_PATH,
  appleWebApp: { capable: true, title: 'Hijabi Gift Till', statusBarStyle: 'default' as const },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceGate workspace="admin">
      <DashboardShell workspace="admin">{children}</DashboardShell>
    </WorkspaceGate>
  );
}
