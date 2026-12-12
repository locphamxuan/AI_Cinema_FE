import type { ApiResponse } from '@/services/apiClient';

/** The backend's `error.details` of a refusal, with the plan's numbers. */
function detailsOf(res: ApiResponse<unknown>): Record<string, unknown> {
  const body = res.rawDetails as { error?: { details?: unknown } } | null | undefined;
  const details = body?.error?.details;
  return typeof details === 'object' && details !== null ? (details as Record<string, unknown>) : {};
}

/** Why a device was refused, in words the Admin can act on; null for a refusal without a device reason. */
export function deviceErrorMessage(res: ApiResponse<unknown>): string | null {
  const d = detailsOf(res);
  switch (res.reason) {
    case 'DEVICE_LIMIT_REACHED': {
      const used = d.maxRegisteredDevices === undefined ? '' : ` (${d.registeredDevices}/${d.maxRegisteredDevices} máy)`;
      return `Thành viên đã dùng hết số thiết bị của gói${used}. Gỡ bớt một thiết bị rồi thêm lại.`;
    }
    case 'DEVICE_CHANGE_LIMIT_REACHED':
      return `Thành viên đã thêm đủ số máy mới mà gói cho phép trong ${d.windowDays ?? 30} ngày gần nhất.`;
    case 'DEVICE_PLATFORM_NOT_SUPPORTED':
      return 'Nền tảng này chưa được hỗ trợ: thành viên chỉ xem được trên điện thoại Android.';
    default:
      return null;
  }
}
