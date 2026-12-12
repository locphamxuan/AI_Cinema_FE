import type { AdminPlan, PlanFeatures, PlanInput } from '@/types/billing';

/** The same bounds the BE checks (membership-plan DTOs), so the form explains before it sends. */
export const MONTHLY_DAYS = { min: 28, max: 31 } as const;
export const MAX_PLAN_DEVICES = 10;
export const MAX_NEW_DEVICES = 30;
export const MAX_PLAN_PRICE_COINS = 100_000;
export const PLAN_QUALITIES = ['360p', '720p', '1080p'] as const;

/** What a new plan starts with: the Free plan's limits, so nothing is given away by accident. */
const NEW_PLAN_FEATURES = { maxRegisteredDevices: 2, maxConcurrentStreams: 1, maxQuality: '720p' };

/** The plan code is not typed: the API generates it from the name. */
export interface PlanForm {
  name: string;
  description: string;
  durationDays: string;
  sortOrder: string;
  isActive: boolean;
  isFeatured: boolean;
  maxRegisteredDevices: string;
  maxConcurrentStreams: string;
  /** Empty = the plan sets no 30-day limit on new devices. */
  maxNewDevicesPer30Days: string;
  maxQuality: string;
}

export type PlanFormErrors = Partial<Record<keyof PlanForm, string>>;

const numberOf = (value: unknown, fallback: number) => (typeof value === 'number' ? value : fallback);

export function planFormOf(plan: AdminPlan | null): PlanForm {
  const features = (plan?.features ?? {}) as PlanFeatures;
  return {
    name: plan?.name ?? '',
    description: plan?.description ?? '',
    durationDays: String(plan?.durationDays ?? 30),
    sortOrder: String(plan?.sortOrder ?? 0),
    isActive: plan?.isActive ?? true,
    isFeatured: plan?.isFeatured ?? false,
    maxRegisteredDevices: String(numberOf(features.maxRegisteredDevices, NEW_PLAN_FEATURES.maxRegisteredDevices)),
    maxConcurrentStreams: String(numberOf(features.maxConcurrentStreams, NEW_PLAN_FEATURES.maxConcurrentStreams)),
    maxNewDevicesPer30Days: features.maxNewDevicesPer30Days ? String(features.maxNewDevicesPer30Days) : '',
    maxQuality: features.maxQuality ?? NEW_PLAN_FEATURES.maxQuality,
  };
}

const wholeIn = (raw: string, min: number, max: number) => {
  const n = Number(raw);
  return raw.trim() !== '' && Number.isInteger(n) && n >= min && n <= max;
};

/** One message per field that would be refused; empty when the form can be sent. */
export function planFormErrors(form: PlanForm, { isFree }: { creating?: boolean; isFree: boolean }): PlanFormErrors {
  const errors: PlanFormErrors = {};
  if (!form.name.trim()) errors.name = 'Hãy nhập tên gói.';
  if (form.description.length > 1000) errors.description = 'Mô tả tối đa 1000 ký tự.';
  if (!isFree && !wholeIn(form.durationDays, MONTHLY_DAYS.min, MONTHLY_DAYS.max)) {
    errors.durationDays = `Gói Tháng kéo dài từ ${MONTHLY_DAYS.min} đến ${MONTHLY_DAYS.max} ngày.`;
  }
  if (!wholeIn(form.sortOrder, 0, 999)) errors.sortOrder = 'Nhập số nguyên từ 0 đến 999.';
  if (!wholeIn(form.maxRegisteredDevices, 1, MAX_PLAN_DEVICES)) {
    errors.maxRegisteredDevices = `Nhập từ 1 đến ${MAX_PLAN_DEVICES} thiết bị.`;
  }
  if (!wholeIn(form.maxConcurrentStreams, 1, MAX_PLAN_DEVICES)) {
    errors.maxConcurrentStreams = `Nhập từ 1 đến ${MAX_PLAN_DEVICES} thiết bị.`;
  } else if (!errors.maxRegisteredDevices && Number(form.maxConcurrentStreams) > Number(form.maxRegisteredDevices)) {
    errors.maxConcurrentStreams = 'Không được nhiều hơn số thiết bị được đăng ký.';
  }
  if (form.maxNewDevicesPer30Days.trim() !== '') {
    if (!wholeIn(form.maxNewDevicesPer30Days, 1, MAX_NEW_DEVICES)) {
      errors.maxNewDevicesPer30Days = `Nhập từ 1 đến ${MAX_NEW_DEVICES} thiết bị, hoặc để trống nếu không giới hạn.`;
    } else if (!errors.maxRegisteredDevices && Number(form.maxNewDevicesPer30Days) < Number(form.maxRegisteredDevices)) {
      errors.maxNewDevicesPer30Days = 'Không được ít hơn số thiết bị được đăng ký.';
    }
  }
  return errors;
}

/** The request body of a valid form; no code (the API makes it from the name), no length for the Free plan. */
export function planInputOf(form: PlanForm, plan: AdminPlan | null): PlanInput {
  return {
    ...(plan ? { isActive: form.isActive } : { period: 'MONTHLY' as const }),
    name: form.name.trim(),
    description: form.description.trim() || undefined,
    ...(plan?.isFree ? {} : { durationDays: Number(form.durationDays) }),
    sortOrder: Number(form.sortOrder),
    isFeatured: form.isFeatured,
    features: {
      maxRegisteredDevices: Number(form.maxRegisteredDevices),
      maxConcurrentStreams: Number(form.maxConcurrentStreams),
      ...(form.maxNewDevicesPer30Days.trim() ? { maxNewDevicesPer30Days: Number(form.maxNewDevicesPer30Days) } : {}),
      maxQuality: form.maxQuality,
    },
  };
}

/** "4 thiết bị · xem cùng lúc 2 · 6 thiết bị mới/30 ngày · tối đa 1080p" for the plan table; empty when unset. */
export function featuresSummary(features: AdminPlan['features']): string {
  const f = (features ?? {}) as PlanFeatures;
  const parts = [
    f.maxRegisteredDevices ? `${f.maxRegisteredDevices} thiết bị` : null,
    f.maxConcurrentStreams ? `xem cùng lúc ${f.maxConcurrentStreams}` : null,
    f.maxNewDevicesPer30Days ? `${f.maxNewDevicesPer30Days} thiết bị mới/30 ngày` : null,
    f.maxQuality ? `tối đa ${f.maxQuality}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** Why a new price cannot be saved, or null. `from` is the datetime-local value, empty = now. */
export function priceError(price: string, from: string, now = Date.now()): string | null {
  if (!wholeIn(price, 1, MAX_PLAN_PRICE_COINS)) return `Giá là số nguyên từ 1 đến ${MAX_PLAN_PRICE_COINS.toLocaleString('vi-VN')} Xu.`;
  if (from && new Date(from).getTime() < now) return 'Chọn thời điểm từ bây giờ trở đi; giá không áp dụng lùi về trước.';
  return null;
}
