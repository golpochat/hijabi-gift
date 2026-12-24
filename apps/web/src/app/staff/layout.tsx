import { WorkspaceGate } from '@/components/permission-gate';
import { DashboardShell } from '@/components/dashboard-shell';
import { privateMeta } from '@/lib/page-meta';
import { TILL_MANIFEST_PATH } from '@/lib/pwa-manifest';

export const metadata = {
  ...privateMeta('Staff', 'Till, your sales, and stock on the Dublin shop floor.'),
  manifest: TILL_MANIFEST_PATH,
  appleWebApp: { capable: true, title: 'Hijabi Gift Till', statusBarStyle: 'default' as const },
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceGate workspace="staff">
      <DashboardShell workspace="staff">{children}</DashboardShell>
    </WorkspaceGate>
  );
}
