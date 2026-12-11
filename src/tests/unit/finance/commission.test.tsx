import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformSettingsPanel } from '@/features/admin/components/PlatformSettingsPanel';
import { CommissionTab } from '@/features/finance/CommissionTab';
import { ContractFeesTab } from '@/features/finance/ContractFeesTab';
import { todayInVietnam } from '@/features/finance/financeFormat';
import { FinanceTab } from '@/features/production/components/project/FinanceTab';
import { isProjectTabVisible } from '@/features/production/lib/capabilities';
import { PERMISSION } from '@/lib/permissions';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const EPISODE = {
  episodeId: 'e3', episodeNumber: 3, episodeTitle: 'Đêm mưa', contractId: 'c1', commissionPercent: 25,
  unlockCount: 40, grossVnd: 2_000_000, refundVnd: 0, netVnd: 2_000_000, commissionVnd: 500_000,
};
const PAYMENT = { id: 'p1', amountVnd: 200_000, paidOn: '2026-12-05', reference: 'FT111', method: 'Chuyển khoản ngân hàng', note: null };
const OWED = {
  movieId: 'm1', movieTitle: 'Mưa Sài Gòn', studioId: 'st1', studioName: 'Studio Sen', commissionPercents: [25],
  unlockCount: 40, grossVnd: 2_000_000, refundVnd: 0, netVnd: 2_000_000, commissionVnd: 500_000,
  paidVnd: 200_000, balanceVnd: 300_000, outstandingVnd: 300_000, episodes: [EPISODE], payments: [PAYMENT],
};
const OVERPAID = {
  ...OWED, movieId: 'm2', movieTitle: 'Gió Bấc', commissionPercents: [20, 30], refundVnd: 1_000_000, netVnd: 1_000_000,
  commissionVnd: 200_000, paidVnd: 500_000, balanceVnd: -300_000, outstandingVnd: 0,
};

describe('Commission tab (Admin)', () => {
  it('lists what each studio is owed per film, most owed first, and records a payment within it', async () => {
    const calls = routeFetch({ '/admin/finance/commissions': [OVERPAID, OWED], '/admin/finance/commissions/m1/payments': {} });
    render(<CommissionTab />);

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Mưa Sài Gòn');
    expect(rows[2]).toHaveTextContent('20% · 30%');
    expect(rows[2]).toHaveTextContent('trả dư 300.000 VND, trừ vào lần sau');
    expect(within(rows[2]).queryByRole('button', { name: 'Ghi nhận thanh toán' })).toBeNull();
    expect(screen.getByText('6 khoản hoa hồng lớn nhất')).toBeInTheDocument();

    await userEvent.click(within(rows[1]).getByRole('button', { name: 'Ghi nhận thanh toán' }));
    const dialog = await screen.findByRole('dialog');
    const amount = within(dialog).getByLabelText('Số tiền');
    expect(amount).toHaveValue('300000');
    await userEvent.clear(amount);
    await userEvent.type(amount, '300001');
    expect(within(dialog).getByText(/Không vượt số còn phải trả/)).toBeInTheDocument();
    await userEvent.clear(amount);
    await userEvent.type(amount, '300000');
    await userEvent.type(within(dialog).getByLabelText('Mã giao dịch'), 'FT222');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi nhận thanh toán' }));
    await waitFor(() => {
      const sent = JSON.parse(calls.find((c) => c.path === '/admin/finance/commissions/m1/payments')!.body as string);
      expect(sent).toEqual({ amountVnd: 300_000, paidOn: todayInVietnam(), reference: 'FT222', studioId: 'st1' });
    });
  });

  it('opens the basis of a commission, episode by episode, with its payments', async () => {
    routeFetch({ '/admin/finance/commissions': [OWED] });
    render(<CommissionTab />);

    await userEvent.click(await screen.findByRole('button', { name: 'Chi tiết' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Tập 3 · Đêm mưa')).toBeInTheDocument();
    expect(within(dialog).getByText(/mã FT111/)).toBeInTheDocument();
    expect(within(dialog).getByText('còn nợ 300.000 VND')).toBeInTheDocument();
  });

  it('says so when no unlock earned a commission yet', async () => {
    routeFetch({ '/admin/finance/commissions': [] });
    render(<CommissionTab />);
    expect(await screen.findByText('Chưa có lượt mở khóa tập nào tính hoa hồng.')).toBeInTheDocument();
  });
});

describe('Contract fees tab', () => {
  it("shows each contract's commission and owes a replaced studio only what was forfeited", async () => {
    const fee = {
      id: 'c1', round: 2, createdAt: '2026-10-01T00:00:00Z', costVnd: 100_000_000, payableVnd: 100_000_000, replaced: false,
      paidVnd: 30_000_000, outstandingVnd: 70_000_000, commissionPercent: 25, studio: { id: 'st1', name: 'Studio Sen' },
      project: { id: 'm1', movie: { title: 'Mưa Sài Gòn' } }, payments: [],
    };
    const replaced = { ...fee, id: 'c9', payableVnd: 10_000_000, replaced: true, paidVnd: 10_000_000, outstandingVnd: 0, commissionPercent: null };
    const calls = routeFetch({ '/admin/finance/contract-fees': [fee, replaced], '/admin/finance/contract-fees/c1/payments': {} });
    render(<ContractFeesTab />);

    expect(await screen.findByText('25%')).toBeInTheDocument();
    expect(screen.getByText('Không có')).toBeInTheDocument();
    expect(screen.getByText('Hãng phim đã bị thay')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ghi nhận thanh toán' }));
    const dialog = await screen.findByRole('dialog');
    const amount = within(dialog).getByLabelText('Số tiền');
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

describe('Commission settings', () => {
  it('saves the default commission, any whole percent from 0 to 100, with no ceiling', async () => {
    signInAs('admin');
    const calls = routeFetch({
      '/platform-settings': { coinRateVnd: 1000, refundOnRemoval: true, defaultCommissionPercent: 20, updatedAt: '2026-12-01T00:00:00.000Z' },
    });
    render(<PlatformSettingsPanel />);

    await userEvent.click(await screen.findByRole('button', { name: 'Hoa hồng Hãng phim' }));
    const preset = screen.getByLabelText('Tỷ lệ hoa hồng mặc định');
    expect(preset).toHaveValue(20);
    const save = screen.getByRole('button', { name: 'Lưu tỷ lệ hoa hồng' });
    expect(save).toBeDisabled();
    await userEvent.clear(preset);
    await userEvent.type(preset, '101');
    expect(screen.getByRole('alert')).toHaveTextContent('Nhập số nguyên từ 0 đến 100.');
    expect(save).toBeDisabled();
    await userEvent.clear(preset);
    await userEvent.type(preset, '90');
    await userEvent.click(save);
    await waitFor(() => {
      const patch = calls.find((c) => c.path === '/platform-settings' && c.method === 'PATCH');
      expect(JSON.parse(patch!.body as string)).toEqual({ defaultCommissionPercent: 90 });
    });
  });
});

describe('Project finance (Content Manager, read-only)', () => {
  it('shows the tab only with finance:project.read', () => {
    expect(isProjectTabVisible('finance', (p) => p === PERMISSION.FINANCE_PROJECT_READ)).toBe(true);
    expect(isProjectTabVisible('finance', () => false)).toBe(false);
  });

  it("shows the film's profit after the commission and each studio's commission, without paying", async () => {
    signInAs('manager');
    const project = assignedProject();
    routeFetch({
      [`/projects/${project.id}/finance`]: {
        film: {
          movieId: project.id, title: 'Mưa Sài Gòn', studioName: 'Studio Sen', createdAt: '2026-10-01T00:00:00Z',
          productionCostVnd: 100_000_000, costEstimated: true, grossSalesVnd: 2_000_000, refundedVnd: 0, revenueVnd: 2_000_000,
          commissionVnd: 500_000, profitVnd: -98_500_000,
        },
        commissions: [OWED],
      },
    });
    render(withProject(project, <FinanceTab />));

    expect(await screen.findByText('-98.500.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Ngân sách dự kiến, chưa ký hợp đồng')).toBeInTheDocument();
    expect(screen.getByText('Studio Sen')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi nhận thanh toán' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Chi tiết' })).toBeInTheDocument();
  });
});
