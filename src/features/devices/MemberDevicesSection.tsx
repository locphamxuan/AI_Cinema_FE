'use client';

import { useState } from 'react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { ErrorNote, Loading } from '@/components/data/ui';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/Toast';
import { useCan } from '@/hooks/useCan';
import { useResource } from '@/hooks/useResource';
import { PERMISSION } from '@/lib/permissions';
import { deviceAdminService } from '@/services/deviceAdminService';
import type { MemberDevices } from '@/types/devices';
import { MemberDevicesView } from './MemberDevicesView';

type Pending =
  | { kind: 'remove'; device: MemberDevices['devices'][number] }
  | { kind: 'end'; session: MemberDevices['activeSessions'][number] };

/**
 * A member's devices loaded from the back office API. An account holding user:manage (the Admin) may remove a device
 * or end a stream, each asked once; any other reader (the Staff) sees the same view without a button.
 */
export function MemberDevicesSection({ userId }: { userId: string }) {
  const can = useCan();
  const canManage = can(PERMISSION.USER_MANAGE);
  const view = useResource(`admin:member-devices:${userId}`, () => deviceAdminService.memberDevices(userId));
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    const res =
      pending.kind === 'remove'
        ? await deviceAdminService.removeDevice(userId, pending.device.id)
        : await deviceAdminService.endStream(userId, pending.session.id);
    setBusy(false);
    setPending(null);
    if (!res.success) {
      toast.error('Không thực hiện được', res.message ?? 'Thử lại sau ít phút.');
    } else {
      toast.success(pending.kind === 'remove' ? 'Đã gỡ thiết bị' : 'Đã dừng phát', 'Thành viên đã nhận thông báo.');
    }
    view.reload();
  };

  if (view.error) return <ErrorNote message={view.error} onRetry={view.reload} />;
  if (!view.data) return <Loading label="Đang tải thiết bị…" />;
  return (
    <>
      <MemberDevicesView
        data={view.data}
        actions={
          canManage
            ? {
                onRemove: (device) => setPending({ kind: 'remove', device }),
                onEndStream: (session) => setPending({ kind: 'end', session }),
              }
            : undefined
        }
      />
      <ConfirmModal
        open={!!pending}
        title={pending?.kind === 'remove' ? `Gỡ thiết bị "${pending.device.name}"?` : 'Dừng phiên xem này?'}
        description={
          pending?.kind === 'remove'
            ? 'Thiết bị này bị đăng xuất ngay, phim đang phát trên đó bị dừng và thiết bị được gỡ khỏi tài khoản.'
            : 'Phim đang phát bị dừng ngay; thành viên có thể mở lại khi còn chỗ trong giới hạn của gói.'
        }
        consequence="Thành viên nhận thông báo trong ứng dụng."
        confirmLabel={pending?.kind === 'remove' ? 'Gỡ thiết bị' : 'Dừng phát'}
        danger
        busy={busy}
        onClose={() => setPending(null)}
        onConfirm={() => void confirm()}
      />
    </>
  );
}

/** The same section in a dialog, opened from a list of members. */
export function MemberDevicesModal({
  member,
  onClose,
}: {
  member: { id: string; fullName: string; email: string };
  onClose: () => void;
}) {
  return (
    <Modal open onClose={onClose} title="Thiết bị của thành viên" subtitle={`${member.fullName} · ${member.email}`} maxWidth="max-w-xl">
      <MemberDevicesSection userId={member.id} />
    </Modal>
  );
}
