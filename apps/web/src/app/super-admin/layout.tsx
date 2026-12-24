import { WorkspaceGate } from '@/components/permission-gate';
import { DashboardShell } from '@/components/dashboard-shell';
import { privateMeta } from '@/lib/page-meta';

export const metadata = privateMeta('Access', 'Roles, people, and permissions for Hijabi Gift.');

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceGate workspace="super-admin">
      <DashboardShell workspace="super-admin">{children}</DashboardShell>
    </WorkspaceGate>
  );
}
