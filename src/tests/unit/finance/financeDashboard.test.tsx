import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '@/components/shell/AppShell';
import { FilmProfitTab } from '@/features/finance/FilmProfitTab';
import { day, percent, signTone, vnd } from '@/features/finance/financeFormat';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/finance',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());

const FILMS = {
  currentPeriod: '2026-11',
  lastSharedPeriod: '2026-10',
  totals: { productionCostVnd: 150_000_000, episodeSalesVnd: 90_000_000, planShareVnd: 30_000_000, revenueVnd: 120_000_000, profitVnd: -30_000_000, marginPercent: -25, costedMovies: 1, brokeEvenMovies: 0 },
  films: [
    { movieId: 'm1', title: 'Mưa Sài Gòn', studioName: 'Studio Sen', createdAt: '2026-10-01T03:00:00Z', productionCostVnd: 150_000_000, episodeSalesVnd: 90_000_000, refundedVnd: 2_000_000, planShareVnd: 30_000_000, revenueVnd: 120_000_000, profitVnd: -30_000_000, breakEven: 'NOT_YET' },
    { movieId: 'm2', title: 'Mưa Sài Gòn', studioName: null, createdAt: '2026-11-05T03:00:00Z', productionCostVnd: 0, episodeSalesVnd: 0, refundedVnd: 0, planShareVnd: 0, revenueVnd: 0, profitVnd: 0, breakEven: 'NO_COST' },
  ],
};

describe('Financial Dashboard formatting', () => {
  it('spells VND, shows "—" when there is nothing to divide by, colours gains and losses', () => {
    expect(vnd(1_500_000)).toBe('1.500.000 VND');
    expect(percent(null)).toBe('—');
    expect(percent(-20)).toBe('-20%');
    expect(signTone(5)).toBe('text-success');
    expect(signTone(-5)).toBe('text-destructive');
    expect(signTone(0)).toBe('');
    expect(day('2026-10-31T18:00:00Z')).toBe('01/11/2026');
  });

});

describe('Profit per film', () => {
  it('reads finance data and omits the Monthly-plan column and any ROI', async () => {
    const calls = routeFetch({ '/admin/finance/films': FILMS });
    render(<FilmProfitTab />);

    expect(await screen.findByText('Studio Sen · tạo ngày 01/10/2026')).toBeInTheDocument();
    expect(calls[0].path).toBe('/admin/finance/films');
    for (const name of ['Bán tập lẻ', 'Tổng doanh thu', 'Lợi nhuận']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    const table = screen.getByRole('table');
    expect(within(table).queryByRole('button', { name: 'Từ gói Tháng' })).toBeNull();
    expect(within(table).queryByRole('button', { name: 'ROI' })).toBeNull();
    expect(screen.queryByText(/ROI/)).toBeNull();
    expect(screen.getByText('đã trừ hoàn 2.000.000 VND')).toBeInTheDocument();
    const loss = screen.getAllByText('-30.000.000 VND');
    expect(loss.some((el) => el.className.includes('text-destructive'))).toBe(true);

    const noCost = screen.getByText('tạo ngày 05/11/2026').closest('tr')!;
    expect(within(noCost).getByText('Chưa có chi phí')).toBeInTheDocument();
    expect(within(noCost).queryByText('—')).toBeNull();
    expect(within(noCost).queryByText('Đã hoà vốn')).toBeNull();
    expect(screen.getByText('Chưa hoà vốn')).toBeInTheDocument();
  });

  it('filters films by name or studio', async () => {
    routeFetch({ '/admin/finance/films': FILMS });
    render(<FilmProfitTab />);
    await userEvent.type(await screen.findByLabelText('Tìm theo tên phim hoặc hãng phim'), 'sen');
    expect(screen.queryByText('tạo ngày 05/11/2026')).not.toBeInTheDocument();
    expect(screen.getByText('Studio Sen · tạo ngày 01/10/2026')).toBeInTheDocument();
  });

  it('shows an empty state without films', async () => {
    routeFetch({ '/admin/finance/films': { ...FILMS, lastSharedPeriod: null, films: [] } });
    render(<FilmProfitTab />);
    expect(await screen.findByText('Chưa có phim nào.')).toBeInTheDocument();
  });
});

describe('Admin menu', () => {
  it('shows "Tài chính" and "Chatbox AI" to an Admin holding the permissions', () => {
    signInAs('admin');
    render(<AppShell area="admin"><div /></AppShell>);
    expect(screen.getByRole('link', { name: 'Tài chính' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Trợ lý AI' })).toBeInTheDocument();
  });

  it('hides them without finance:report.read and support:knowledge.manage', () => {
    signInAs('admin', []);
    render(<AppShell area="admin"><div /></AppShell>);
    expect(screen.queryByRole('link', { name: 'Tài chính' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Trợ lý AI' })).toBeNull();
  });
});
