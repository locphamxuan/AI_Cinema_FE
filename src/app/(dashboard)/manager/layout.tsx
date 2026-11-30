import { Suspense } from 'react';
import { AreaGuard } from '@/components/auth/AreaGuard';
import { AppShell } from '@/components/shell/AppShell';

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <AreaGuard area="manager">
      <Suspense>
        <AppShell area="manager">{children}</AppShell>
      </Suspense>
    </AreaGuard>
  );
}
