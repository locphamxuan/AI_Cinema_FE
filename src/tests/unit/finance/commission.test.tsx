import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformSettingsPanel } from '@/features/admin/components/PlatformSettingsPanel';
import { CommissionTab } from '@/features/finance/CommissionTab';
import { FinanceTab } from '@/features/production/components/project/FinanceTab';
import { isProjectTabVisible } from '@/features/production/lib/capabilities';
import { PERMISSION } from '@/lib/permissions';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const EPISODE = {
  episodeId: 'e3', episodeNumber: 3, seasonNumber: 2, seasonEpisodeNumber: 1, multiSeason: true, episodeTitle: 'Đêm mưa',
  contractId: 'c1', commissionPercent: 25,
  unlockCount: 40, grossVnd: 2_000_000, refundVnd: 0, netVnd: 2_000_000, commissionVnd: 500_000,
};
const EARNED = {
  movieId: 'm1', movieTitle: 'Mưa Sài Gòn', studioId: 'st1', studioName: 'Studio Sen', commissionPercents: [25],
  unlockCount: 40, grossVnd: 2_000_000, refundVnd: 0, netVnd: 2_000_000, commissionVnd: 500_000, episodes: [EPISODE],
};
const REFUNDED = {
  ...EARNED, movieId: 'm2', movieTitle: 'Gió Bấc', commissionPercents: [20, 30], unlockCount: 10, refundVnd: 1_000_000,
  netVnd: 1_000_000, commissionVnd: 200_000,
};

describe('Commission tab (Admin)', () => {
  it('lists what each studio earns per film, largest first, with no payment recording', async () => {
    routeFetch({ '/admin/finance/commissions': [REFUNDED, EARNED] });
    render(<CommissionTab />);

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Mưa Sài Gòn');
    expect(rows[2]).toHaveTextContent('20% · 30%');
    expect(rows[2]).toHaveTextContent('đã trừ hoàn 1.000.000 VND');
    expect(within(table).getByText('Hoa hồng được hưởng')).toBeInTheDocument();
    expect(screen.getByText('Hoa hồng hãng phim được hưởng')).toBeInTheDocument();
    expect(screen.getByText('700.000 VND')).toBeInTheDocument();
    expect(screen.getByText('6 khoản hoa hồng lớn nhất')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi nhận thanh toán' })).toBeNull();
    for (const gone of ['Đã trả', 'Còn nợ', 'Còn nợ Hãng phim', 'Hoa hồng phát sinh']) expect(screen.queryByText(gone)).toBeNull();
  });

  it('opens the basis of a commission, episode by episode, without a payment history', async () => {
    routeFetch({ '/admin/finance/commissions': [EARNED] });
    render(<CommissionTab />);

    await userEvent.click(await screen.findByRole('button', { name: 'Chi tiết' }));
    const dialog = await screen.findByRole('dialog');
    // Episode 3 of the film is the first of season 2: counted within its season, as the studio numbers it.
    const rows = within(dialog).getAllByRole('row').map((r) => r.textContent);
    expect(rows[1]).toBe('Mùa 2');
    expect(rows[2]).toContain('Tập 1 · Đêm mưa');
    // Owner, 13/12/2026: no refund column and no formula line.
    expect(within(dialog).queryByText('Đã hoàn')).toBeNull();
    expect(within(dialog).queryByText(/Hoa hồng =/)).toBeNull();
    expect(within(dialog).queryByText('Các lần thanh toán')).toBeNull();
    expect(within(dialog).queryByText(/còn nợ/)).toBeNull();
    expect(within(dialog).getByText(/Hoa hồng Hãng phim được hưởng/)).toHaveTextContent('500.000 VND');
  });

  it('lists the seasons in order, and no season heading for a film without seasons', async () => {
    const first = { ...EPISODE, episodeId: 'e1', episodeNumber: 1, seasonNumber: 1, episodeTitle: 'Mở đầu' };
    const single = { ...EARNED, movieId: 'm3', movieTitle: 'An Yên', commissionVnd: 1, episodes: [{ ...first, multiSeason: false }] };
    routeFetch({ '/admin/finance/commissions': [{ ...EARNED, episodes: [first, EPISODE] }, single] });
    render(<CommissionTab />);

    const details = await screen.findAllByRole('button', { name: 'Chi tiết' });
    expect(screen.queryByText(/Hoa hồng =/)).toBeNull();
    await userEvent.click(details[0]);
    let rows = within(await screen.findByRole('dialog')).getAllByRole('row').map((r) => r.textContent);
    expect([rows[1], rows[3]]).toEqual(['Mùa 1', 'Mùa 2']);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(details[1]);
    rows = within(await screen.findByRole('dialog')).getAllByRole('row').map((r) => r.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain('Tập 1 · Mở đầu');
  });

  it('says so when no unlock earned a commission yet', async () => {
    routeFetch({ '/admin/finance/commissions': [] });
    render(<CommissionTab />);
    expect(await screen.findByText('Chưa có lượt mở khóa tập nào tính hoa hồng.')).toBeInTheDocument();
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
        commissions: [EARNED],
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
