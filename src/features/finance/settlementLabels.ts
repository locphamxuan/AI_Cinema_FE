import type { Tone } from '@/features/production/lib/labels';
import type { AdjustmentKind, PaymentStatus, SettlementPeriodStatus, StatementStatus } from '@/types/settlement';

type Label = { label: string; tone: Tone };

export const PERIOD_STATUS: Record<SettlementPeriodStatus, Label> = {
  DRAFT: { label: 'Bản nháp', tone: 'amber' },
  FINALIZED: { label: 'Đã chốt', tone: 'emerald' },
};

export const STATEMENT_STATUS: Record<StatementStatus, Label> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  FINALIZED: { label: 'Chờ Hãng phim xác nhận', tone: 'blue' },
  ACKNOWLEDGED: { label: 'Đã xác nhận', tone: 'emerald' },
  DISPUTED: { label: 'Đang khiếu nại', tone: 'rose' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, Label> = {
  NOTHING_DUE: { label: 'Không phải trả', tone: 'neutral' },
  UNPAID: { label: 'Chưa trả', tone: 'amber' },
  PARTIALLY_PAID: { label: 'Đã trả một phần', tone: 'blue' },
  PAID: { label: 'Đã trả đủ', tone: 'emerald' },
  ON_HOLD: { label: 'Tạm giữ', tone: 'rose' },
};

export const ADJUSTMENT_KIND: Record<AdjustmentKind, string> = {
  MANUAL: 'Điều chỉnh thủ công',
  CARRY_OVER: 'Chuyển số âm kỳ trước',
  SVOD_RECALCULATION: 'Tính lại chia gói Tháng',
};

/** "Tháng 11/2026" from "2026-11". */
export function monthLabel(period: string): string {
  const [year, month] = period.split('-');
  return `Tháng ${Number(month)}/${year}`;
}

/** The month before "YYYY-MM". */
export function previousPeriod(period: string): string {
  const [year, month] = period.split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

/** Today in Vietnam as YYYY-MM-DD, the default day of a transfer. */
export function todayInVietnam(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}
