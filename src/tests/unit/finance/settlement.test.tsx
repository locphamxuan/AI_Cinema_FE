import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContractFeesTab } from '@/features/finance/ContractFeesTab';
import { SettlementTab } from '@/features/finance/SettlementTab';
import { monthLabel, previousPeriod, todayInVietnam } from '@/features/finance/settlementLabels';
import { routeFetch } from '@/tests/support/routeFetch';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const PERIOD = { period: '2026-11', status: 'DRAFT', calculatedAt: '2026-12-01T03:00:00Z', finalizedAt: null, finalizedBy: null, statements: 1, totalDueVnd: 1_500_000, paidVnd: 0 };
const SUMMARY = {
  id: 's1', number: 'SK-202611-AB12CD34', period: '2026-11', status: 'FINALIZED', svodShareVnd: 1_000_000, tvodShareVnd: 500_000, adjustmentVnd: 0,
  totalDueVnd: 1_500_000, paidVnd: 0, outstandingVnd: 1_500_000, paymentStatus: 'UNPAID', finalizedAt: '2026-12-02T03:00:00Z',
  acknowledgeBy: '2026-12-09T03:00:00Z', acknowledgedAt: null, studio: { id: 'st1', name: 'Studio Sen' }, _count: { disputes: 1 },
};
const DETAIL = {
  ...SUMMARY,
  acknowledgedBy: null,
  lines: [
    { id: 'l1', source: 'TVOD', grossVnd: 2_000_000, refundVnd: 0, netVnd: 2_000_000, sharePercent: 25, studioShareVnd: 500_000, unlockCount: 40, watchSeconds: null, totalWatchSeconds: null, movieShareVnd: null,
      movie: { id: 'm1', title: 'Mưa Sài Gòn' }, episode: { id: 'e1', episodeNumber: 3, title: 'Đêm mưa' }, contract: { id: 'c1', contractNo: 'AIC-2026-C1-R2' } },
  ],
  adjustments: [{ id: 'a1', kind: 'CARRY_OVER', amountVnd: -200_000, reason: 'Số âm tháng 10', createdAt: '2026-12-01T03:00:00Z', createdBy: null, sourceStatement: null }],
  payments: [],
  disputes: [{ id: 'd1', reason: 'Thiếu lượt mở khóa tập 3', status: 'OPEN', response: null, createdAt: '2026-12-03T03:00:00Z', resolvedAt: null, raisedBy: { id: 'u1', fullName: 'Kế toán Sen' }, resolvedBy: null }],
};

describe('settlement labels', () => {
  it('names months and the day in Vietnam', () => {
    expect(monthLabel('2026-01')).toBe('Tháng 1/2026');
    expect(previousPeriod('2026-01')).toBe('2025-12');
    expect(previousPeriod('2026-11')).toBe('2026-10');
    expect(todayInVietnam(new Date('2026-11-30T18:00:00Z'))).toBe('2026-12-01');
  });
});

describe('Settlement tab', () => {
  it('works out last month when it was not yet, then lists its statements', async () => {
    const calls = routeFetch({ '/admin/finance/settlements': { currentPeriod: '2026-12', periods: [] }, '/admin/finance/settlements/2026-11/recalculate': { statements: 1 } });
    render(<SettlementTab />);
    expect(await screen.findByText('Chưa có tháng nào được tính.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tính Tháng 11/2026' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/admin/finance/settlements/2026-11/recalculate' && c.method === 'POST')).toBe(true));
  });

  it('finalizes a draft month only after asking', async () => {
    const calls = routeFetch({
      '/admin/finance/settlements': { currentPeriod: '2026-12', periods: [PERIOD] },
      '/admin/finance/settlements/2026-11/statements': [{ ...SUMMARY, status: 'DRAFT' }],
      '/admin/finance/settlements/2026-11/finalize': { statements: 1 },
    });
    render(<SettlementTab />);
    expect(await screen.findByText('SK-202611-AB12CD34')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Tính Tháng/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Chốt' }));
    const dialog = await screen.findByRole('dialog');
    expect(calls.some((c) => c.path.endsWith('/finalize'))).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Chốt và gửi Hãng phim' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/admin/finance/settlements/2026-11/finalize')).toBe(true));
  });

  it('adds a manual adjustment with its reason to a draft month', async () => {
    const calls = routeFetch({
      '/admin/finance/settlements': { currentPeriod: '2026-12', periods: [PERIOD] },
      '/studios': [{ id: '2f1c7e1a-3b4d-4c5e-8f90-1a2b3c4d5e6f', name: 'Studio Sen' }],
      '/admin/finance/settlements/2026-11/adjustments': {},
    });
    render(<SettlementTab />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm điều chỉnh' }));
    const dialog = await screen.findByRole('dialog');
    const studio = within(dialog).getAllByRole('combobox', { name: 'Hãng phim' }).find((el) => el.tagName === 'SELECT')!;
    await waitFor(() => expect(within(studio).getByRole('option', { name: 'Studio Sen' })).toBeInTheDocument());
    await userEvent.selectOptions(studio, '2f1c7e1a-3b4d-4c5e-8f90-1a2b3c4d5e6f');
    await userEvent.type(within(dialog).getByLabelText('Số tiền điều chỉnh'), '-500000');
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Hoàn tiền tập 3');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm điều chỉnh' }));
    await waitFor(() => {
      const sent = calls.find((c) => c.path === '/admin/finance/settlements/2026-11/adjustments');
      expect(JSON.parse(sent!.body as string)).toEqual({ studioId: '2f1c7e1a-3b4d-4c5e-8f90-1a2b3c4d5e6f', amountVnd: -500_000, reason: 'Hoàn tiền tập 3' });
    });
  });

  it('opens a statement with its basis, records a payment and answers a dispute', async () => {
    const calls = routeFetch({
      '/admin/finance/settlements': { currentPeriod: '2026-12', periods: [{ ...PERIOD, status: 'FINALIZED', finalizedAt: '2026-12-02T03:00:00Z' }] },
      '/admin/finance/settlements/2026-11/statements': [SUMMARY],
      '/admin/finance/statements/s1': DETAIL,
      '/admin/finance/statements/s1/payments': {},
      '/admin/finance/disputes/d1/resolve': {},
    });
    render(<SettlementTab />);
    expect(await screen.findByText('1 khiếu nại chờ trả lời')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Xem' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('40 lượt mở khóa')).toBeInTheDocument();
    expect(within(dialog).getByText('Tập 3 · Đêm mưa · HĐ AIC-2026-C1-R2')).toBeInTheDocument();
    expect(within(dialog).getByText('Chuyển số âm kỳ trước: -200.000 VND')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi nhận thanh toán' }));
    const pay = (await screen.findAllByRole('dialog')).at(-1)!;
    await userEvent.type(within(pay).getByLabelText('Mã giao dịch'), 'FT123456');
    await userEvent.click(within(pay).getByRole('button', { name: 'Ghi nhận thanh toán' }));
    await waitFor(() => {
      const sent = JSON.parse(calls.find((c) => c.path === '/admin/finance/statements/s1/payments')!.body as string);
      expect(sent).toMatchObject({ amountVnd: 1_500_000, reference: 'FT123456' });
    });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Trả lời khiếu nại' }));
    const answer = (await screen.findAllByRole('dialog')).at(-1)!;
    await userEvent.type(within(answer).getByRole('textbox'), 'Đã kiểm tra lại số liệu');
    await userEvent.click(within(answer).getByRole('button', { name: 'Gửi trả lời' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/admin/finance/disputes/d1/resolve')).toBe(true));
  });
});

describe('Contract fees tab', () => {
  it('records a fixed-fee payment, never above what is owed', async () => {
    const fee = {
      id: 'c1', round: 2, createdAt: '2026-10-01T00:00:00Z', costVnd: 100_000_000, paidVnd: 30_000_000, outstandingVnd: 70_000_000,
      svodSharePercent: 20, tvodSharePercent: 25, studio: { id: 'st1', name: 'Studio Sen' }, project: { id: 'm1', movie: { title: 'Mưa Sài Gòn' } }, payments: [],
    };
    const calls = routeFetch({ '/admin/finance/contract-fees': [fee], '/admin/finance/contract-fees/c1/payments': {} });
    render(<ContractFeesTab />);
    expect(await screen.findByText('Gói Tháng 20% · Mở khóa tập 25%')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ghi nhận thanh toán' }));
    const dialog = await screen.findByRole('dialog');
    const amount = within(dialog).getByLabelText('Số tiền');
    await userEvent.clear(amount);
    await userEvent.type(amount, '80000000');
    expect(within(dialog).getByText(/Không vượt số còn phải trả/)).toBeInTheDocument();
    await userEvent.clear(amount);
    await userEvent.type(amount, '20000000');
    await userEvent.type(within(dialog).getByLabelText('Mã giao dịch'), 'FT999');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi nhận thanh toán' }));
    await waitFor(() => {
      const sent = JSON.parse(calls.find((c) => c.path === '/admin/finance/contract-fees/c1/payments')!.body as string);
      expect(sent).toMatchObject({ amountVnd: 20_000_000, reference: 'FT999' });
    });
  });
});
