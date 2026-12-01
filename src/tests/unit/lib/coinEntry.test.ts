import { describe, expect, it } from 'vitest';
import { describeLine } from '@/lib/coinEntry';

describe('describeLine', () => {
  it('renders the backend English ledger notes in Vietnamese', () => {
    expect(describeLine('Joined the plan Gói tháng')).toBe('Đã đăng ký gói Gói tháng');
    expect(describeLine('Renewal cycle 3')).toBe('Gia hạn chu kỳ 3');
    expect(describeLine('Daily check-in, day 2 of the streak')).toBe('Điểm danh ngày 2 của chuỗi');
    expect(describeLine('Top-up VNPAY')).toBe('Nạp Coin qua VNPay');
    expect(describeLine('Reward spin: 50 Coin thưởng')).toBe('Vòng quay: 50 Coin thưởng');
  });

  it('shows a note it does not know as written and keeps an empty note empty', () => {
    expect(describeLine('Ghi chú nội bộ')).toBe('Ghi chú nội bộ');
    expect(describeLine(null)).toBeNull();
  });
});