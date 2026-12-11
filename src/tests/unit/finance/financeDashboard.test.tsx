import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '@/components/shell/AppShell';
import { FilmProfitTab } from '@/features/finance/FilmProfitTab';
import { day, signTone, vnd } from '@/features/finance/financeFormat';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/finance',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());

const FILMS = {
  totals: { productionCostVnd: 150_000_000, revenueVnd: 90_000_000, commissionVnd: 18_000_000, profitVnd: -78_000_000, costedMovies: 2, planRevenueVnd: 30_000_000, platformProfitVnd: -48_000_000 },
  planMonths: [{ period: '2026-11', revenueVnd: 30_000_000, payments: 10 }],
  films: [
    { movieId: 'm1', title: 'Mưa Sài Gòn', studioName: 'Studio Sen', createdAt: '2026-10-01T03:00:00Z', productionCostVnd: 150_000_000, costEstimated: false, grossSalesVnd: 92_000_000, refundedVnd: 2_000_000, revenueVnd: 90_000_000, commissionVnd: 18_000_000, profitVnd: -78_000_000 },
    { movieId: 'm2', title: 'Mưa Sài Gòn', studioName: null, createdAt: '2026-11-05T03:00:00Z', productionCostVnd: 20_000_000, costEstimated: true, grossSalesVnd: 0, refundedVnd: 0, revenueVnd: 0, commissionVnd: 0, profitVnd: -20_000_000 },
  ],
};

describe('Financial Dashboard formatting', () => {
  it('spells VND and colours gains and losses', () => {
    expect(vnd(1_500_000)).toBe('1.500.000 VND');
    expect(signTone(5)).toBe('text-success');
    expect(signTone(-5)).toBe('text-destructive');
    expect(signTone(0)).toBe('');
    expect(day('2026-10-31T18:00:00Z')).toBe('01/11/2026');
  });
});

describe('Profit per film', () => {
  it('shows the Monthly plan as platform revenue and each film after its cost and commission, with no ROI', async () => {
    const calls = routeFetch({ '/admin/finance/films': FILMS });
    render(<FilmProfitTab />);

    expect(await screen.findByText('Studio Sen · tạo ngày 01/10/2026')).toBeInTheDocument();
    expect(calls[0].path).toBe('/admin/finance/films');
    for (const name of ['Chi phí sản xuất', 'Doanh thu mở khóa tập', 'Hoa hồng Hãng phim', 'Lợi nhuận']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /gói/ })).toBeNull();
    expect(screen.getByText('Lợi nhuận = Doanh thu mở khóa tập − Chi phí sản xuất − Hoa hồng Hãng phim.')).toBeInTheDocument();
    expect(screen.getByText('Lợi nhuận nền tảng')).toBeInTheDocument();
    expect(screen.getByText('-48.000.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Doanh thu gói Tháng theo tháng')).toBeInTheDocument();
    expect(screen.getByText('ngân sách dự kiến')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).queryByRole('button', { name: 'ROI' })).toBeNull();
    expect(screen.queryByText(/ROI/)).toBeNull();
    expect(screen.queryByText(/hoà vốn/)).toBeNull();
    expect(screen.queryByText(/Biên lợi nhuận/)).toBeNull();
    expect(screen.getByText('đã trừ hoàn 2.000.000 VND')).toBeInTheDocument();
    expect(screen.getAllByText('18.000.000 VND').length).toBeGreaterThan(0);
    const loss = screen.getAllByText('-78.000.000 VND');
    expect(loss.some((el) => el.className.includes('text-destructive'))).toBe(true);
  });

  it('filters films by name or studio', async () => {
    routeFetch({ '/admin/finance/films': FILMS });
    render(<FilmProfitTab />);
    await userEvent.type(await screen.findByLabelText('Tìm theo tên phim hoặc hãng phim'), 'sen');
    expect(screen.queryByText('tạo ngày 05/11/2026')).not.toBeInTheDocument();
    expect(screen.getByText('Studio Sen · tạo ngày 01/10/2026')).toBeInTheDocument();
  });

  it('shows an empty state without films', async () => {
    routeFetch({ '/admin/finance/films': { ...FILMS, films: [] } });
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
