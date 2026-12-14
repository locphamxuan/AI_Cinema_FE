import { describe, expect, it } from 'vitest';
import { COIN_ENTRY_TYPES, describeLine } from '@/lib/coinEntry';

describe('describeLine', () => {
  it('renders the backend English ledger notes in Vietnamese', () => {
    expect(describeLine('Joined the plan Gói tháng')).toBe('Đã đăng ký gói Gói tháng');
    expect(describeLine('Renewal cycle 3')).toBe('Gia hạn chu kỳ 3');
    expect(describeLine('Daily check-in, day 2 of the streak')).toBe('Điểm danh ngày 2 của chuỗi');
    expect(describeLine('Top-up VNPAY')).toBe('Nạp Xu qua VNPay');
    expect(describeLine('Reward spin: 50 Xu thưởng')).toBe('Vòng quay: 50 Xu thưởng');
  });

  it('shows a note it does not know as written and keeps an empty note empty', () => {
    expect(describeLine('Ghi chú nội bộ')).toBe('Ghi chú nội bộ');
    expect(describeLine(null)).toBeNull();
  });
});

describe('COIN_ENTRY_TYPES', () => {
  it('offers no filter for removed entries: Bonus Coins never expire and no balance is corrected by hand', () => {
    expect(COIN_ENTRY_TYPES).not.toContain('BONUS_EXPIRY');
    expect(COIN_ENTRY_TYPES).not.toContain('ADJUSTMENT');
  });
});
