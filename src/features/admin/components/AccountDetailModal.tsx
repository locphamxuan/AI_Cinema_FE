'use client';

import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { ErrorNote, Loading } from '@/components/data/ui';
import { useResource } from '@/hooks/useResource';
import { formatNumber } from '@/lib/format';
import { billingAdminService } from '@/services/billingAdminService';
import type { AccountRow } from '@/services/adminService';
import { MemberDevicesSection } from '@/features/devices/MemberDevicesSection';
import { BACKEND_ROLE_LABEL, ROLE_TONE } from '../roles';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

/**
 * Card of one account: every field plus its Coin wallet and, for a member, their devices. Only the device section
 * acts (an Admin removes a device or ends a stream); nothing here changes the account itself.
 */
export function AccountDetailModal({ account, onClose }: { account: AccountRow; onClose: () => void }) {
  const wallet = useResource(`admin:account-wallet:${account.id}`, () => billingAdminService.wallet(account.id));
  const w = wallet.data;

  return (
    <Modal open onClose={onClose} title="Chi tiết tài khoản" subtitle={`${account.fullName} · ${account.email}`}
      maxWidth={account.role === 'MEMBER' ? 'max-w-xl' : 'max-w-md'}
    >
      <dl className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Họ tên</dt>
          <dd className="font-medium text-right">{account.fullName}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Email</dt>
          <dd className="font-medium text-right break-all">{account.email}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Vai trò</dt>
          <dd>
            <Badge tone={ROLE_TONE[account.role]}>{BACKEND_ROLE_LABEL[account.role]}</Badge>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Trạng thái</dt>
          <dd className={`font-medium ${account.isActive ? 'text-success' : 'text-destructive'}`}>{account.isActive ? 'Đang hoạt động' : 'Đã khoá'}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Ngày tạo</dt>
          <dd className="font-medium">{dateFormat.format(new Date(account.createdAt))}</dd>
        </div>
      </dl>

      <div className="mt-4 border-t border-border pt-4">
        <h3 className="mb-2 text-sm font-semibold">Ví Xu</h3>
        {wallet.error && <ErrorNote message={wallet.error} onRetry={wallet.reload} />}
        {wallet.loading && !w && <Loading />}
        {w && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-border p-3">
              <p className="text-muted-foreground">Xu chính</p>
              <p className="text-lg font-bold tabular-nums">{formatNumber(w.mainBalance)}</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-muted-foreground">Xu thưởng</p>
              <p className="text-lg font-bold tabular-nums">{formatNumber(w.bonusBalance)}</p>
            </div>
          </div>
        )}
        {!wallet.loading && !w && !wallet.error && <p className="text-xs text-muted-foreground">Tài khoản này không có ví Xu.</p>}
      </div>

      {account.role === 'MEMBER' && (
        <div className="mt-4 border-t border-border pt-4">
          <h3 className="mb-2 text-sm font-semibold">Thiết bị</h3>
          <MemberDevicesSection userId={account.id} />
        </div>
      )}
    </Modal>
  );
}