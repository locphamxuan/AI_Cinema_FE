'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { MemberDevicesModal } from '@/features/devices/MemberDevicesSection';
import { useResource } from '@/hooks/useResource';
import { adminService } from '@/services/adminService';
import { billingAdminService } from '@/services/billingAdminService';
import { useCan } from '@/hooks/useCan';
import { PERMISSION } from '@/lib/permissions';
import { Panel, Empty, ErrorNote, Loading } from '@/components/data/ui';
import { MetaPager } from '@/components/data/MetaPager';
import { formatDay } from '@/lib/format';
import type { AccountRow } from '@/services/adminService';
import type { AdminSubscription, SubscriptionStatus } from '@/types/billing';

const PAGE_SIZE = 20;
/** Enough of the subscription list to tell, for the members on screen, which plan each one holds. */
const SUBSCRIPTION_SCAN_LIMIT = 200;

const SUBSCRIPTION_STATUS: Record<SubscriptionStatus, string> = {
  PENDING: 'Chờ thanh toán',
  ACTIVE: 'Đang chạy',
  PAST_DUE: 'Gia hạn lỗi',
  CANCELLED: 'Đã huỷ',
  EXPIRED: 'Hết hạn',
};

/** Read-only member lookup for Staff: name, email, the plan the member holds, if any, and their devices. */
export function StaffMembersLookup() {
  const can = useCan();
  const canPlans = can(PERMISSION.BILLING_SUBSCRIPTION_READ);
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<AccountRow | null>(null);
  const list = useResource(`staff:members:${page}`, () => adminService.listAccounts({ role: 'MEMBER', page, limit: PAGE_SIZE }));
  // One wide read of the plans lets each member on screen show the plan it holds; no plan, no plan shown.
  const plans = useResource(canPlans ? 'staff:member-plans' : 'off', () =>
    billingAdminService.listSubscriptions({ limit: SUBSCRIPTION_SCAN_LIMIT }),
  );
  const members = list.data?.data ?? null;
  const meta = list.data?.meta;

  const planOf = useMemo(() => {
    const map = new Map<string, AdminSubscription>();
    for (const row of plans.data?.data ?? []) map.set(row.user.id, row);
    return map;
  }, [plans.data]);

  return (
    <Panel
      title="Thành viên"
      description={`Danh sách thành viên${meta ? ` (${meta.totalItems})` : ''} và gói đang dùng (nếu có).`}
    >
      {list.error && <ErrorNote message={list.error} onRetry={list.reload} />}
      {list.loading && !members && <Loading label="Đang tải danh sách thành viên…" />}
      {members?.length === 0 && <Empty>Chưa có thành viên nào.</Empty>}
      {members && meta && members.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-xs table-cells">
              <thead className="text-muted-foreground text-left">
                <tr>
                  <th className="py-2 font-medium">Thành viên</th>
                  <th className="py-2 font-medium">Gói thành viên</th>
                  <th className="py-2 font-medium">Trạng thái</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {members.map((member) => {
                  const plan = planOf.get(member.id);
                  return (
                    <tr key={member.id} className="hover:bg-accent/50">
                      <td className="py-2.5">
                        <span className="block font-medium text-foreground">{member.fullName}</span>
                        <p className="text-[11px] text-muted-foreground">{member.email}</p>
                      </td>
                      <td className="py-2.5">
                        {plan ? (
                          <>
                            <span className="font-medium">{plan.plan.name}</span>
                            {plan.source === 'REWARD' && <span className="ml-1 text-primary">(vòng quay)</span>}
                            <p className="text-[11px] text-muted-foreground">
                              {SUBSCRIPTION_STATUS[plan.status]} · đến {formatDay(plan.currentPeriodEnd)}
                            </p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">Chưa đăng ký gói</span>
                        )}
                      </td>
                      <td className="py-2.5">
                        <span className={member.isActive ? 'text-success' : 'text-destructive'}>{member.isActive ? 'Hoạt động' : 'Khoá'}</span>
                      </td>
                      <td className="py-2.5 text-right">
                        <Button size="sm" variant="secondary" onClick={() => setViewing(member)}>
                          Thiết bị
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <MetaPager meta={meta} onPage={setPage} />
        </>
      )}
      {viewing && <MemberDevicesModal member={viewing} onClose={() => setViewing(null)} />}
    </Panel>
  );
}