'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { toast } from '@/components/ui/Toast';
import { useAction } from '@/hooks/useAction';
import { deviceAdminService } from '@/services/deviceAdminService';
import type { DeviceRow, MemberDevices } from '@/types/devices';
import { deviceErrorMessage } from './deviceErrors';
import { platformOptions } from './devicePlatforms';
import { MemberPicker } from './MemberPicker';

const NAME_MAX = 120;

/** Adds a device to a member the Admin picks, or renames one and corrects its platform. */
export function DeviceFormModal({
  device,
  onClose,
  onSaved,
}: {
  /** null adds a new device. */
  device: DeviceRow | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [member, setMember] = useState<MemberDevices['member'] | null>(device?.user ?? null);
  const [name, setName] = useState(device?.name ?? '');
  const [platform, setPlatform] = useState(device?.platform ?? 'ANDROID');
  const { busy, run } = useAction();

  const trimmed = name.trim();
  const changed = !device || trimmed !== device.name || platform !== device.platform;
  const valid = Boolean(member) && trimmed.length > 0 && changed;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member || !valid) return;
    const saved = await run(
      () =>
        device
          ? deviceAdminService.update(member.id, device.id, {
              ...(trimmed !== device.name ? { name: trimmed } : {}),
              ...(platform !== device.platform ? { platform } : {}),
            })
          : deviceAdminService.create(member.id, { name: trimmed, platform }),
      device ? 'Đã lưu thiết bị' : 'Đã thêm thiết bị',
      (res) => {
        const reason = deviceErrorMessage(res);
        if (reason) toast.error(device ? 'Không lưu được thiết bị' : 'Không thêm được thiết bị', reason);
        return Boolean(reason);
      },
    );
    if (saved) {
      onClose();
      await onSaved();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={device ? 'Sửa thiết bị' : 'Thêm thiết bị'}
      subtitle={device ? `${device.user.fullName} · ${device.user.email}` : 'Thiết bị chiếm một chỗ trong giới hạn thiết bị của gói thành viên đang dùng.'}
      maxWidth="max-w-md"
      tone="info"
    >
      <form onSubmit={submit} className="space-y-4">
        {!device && <MemberPicker value={member} onChange={setMember} />}
        <FormField label="Tên thiết bị" required>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX}
            placeholder="Ví dụ: Samsung Galaxy A54"
            className={fieldInputClass}
          />
        </FormField>
        <FormField label="Nền tảng" required hint="Thành viên chỉ xem được trên điện thoại Android.">
          <Select aria-label="Nền tảng" value={platform} onChange={setPlatform} options={platformOptions(device?.platform)} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={!valid || busy}>
            {device ? 'Lưu' : 'Thêm thiết bị'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
