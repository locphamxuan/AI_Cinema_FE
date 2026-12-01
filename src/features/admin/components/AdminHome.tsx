'use client';

import { useCan } from '@/hooks/useCan';
import { ADMIN_SECTIONS, opensSection } from '../sections';
import { AdminExecutivePortal } from './AdminExecutivePortal';

/** /admin renders the what the Admin must decide and the platform charts. */
export function AdminHome() {
  const can = useCan();
  const hasAccess = ADMIN_SECTIONS.some((s) => opensSection(s, can));

  if (!hasAccess) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Tài khoản của bạn chưa được cấp quyền quản trị nào. Hãy nhờ Quản trị viên cấp quyền ở mục Phân quyền.
      </p>
    );
  }

  return <AdminExecutivePortal />;
}
