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
  currentPeriod: '2026-11',
  lastSharedPeriod: '2026-10',
  totals: { productionCostVnd: 150_000_000, episodeSalesVnd: 90_000_000, revenueVnd: 120_000_000, studioShareVnd: 12_000_000, profitVnd: -42_000_000, costedMovies: 1 },
  films: [
    { movieId: 'm1', title: 'Mưa Sài Gòn', studioName: 'Studio Sen', createdAt: '2026-10-01T03:00:00Z', productionCostVnd: 150_000_000, episodeSalesVnd: 90_000_000, refundedVnd: 2_000_000, revenueVnd: 120_000_000, studioShareVnd: 12_000_000, profitVnd: -42_000_000 },
    { movieId: 'm2', title: 'Mưa Sài Gòn', studioName: null, createdAt: '2026-11-05T03:00:00Z', productionCostVnd: 0, episodeSalesVnd: 0, refundedVnd: 0, revenueVnd: 0, studioShareVnd: 0, profitVnd: 0 },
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
  it('shows revenue, the studio share and profit after it, with no break-even or ROI', async () => {
    const calls = routeFetch({ '/admin/finance/films': FILMS });
    render(<FilmProfitTab />);

    expect(await screen.findByText('Studio Sen · tạo ngày 01/10/2026')).toBeInTheDocument();
    expect(calls[0].path).toBe('/admin/finance/films');
    for (const name of ['Phí sản xuất', 'Tổng doanh thu theo tập phim', 'Phần chia Hãng phim', 'Lợi nhuận']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /gói thành viên/ })).toBeNull();
    expect(screen.queryByText(/Xu thưởng không tính/)).toBeNull();
    expect(screen.getByText('Lợi nhuận = Tổng doanh thu − Phí sản xuất − Phần chia Hãng phim.')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).queryByRole('button', { name: 'ROI' })).toBeNull();
    expect(screen.queryByText(/ROI/)).toBeNull();
    expect(screen.queryByText(/hoà vốn/)).toBeNull();
    expect(screen.queryByText(/Biên lợi nhuận/)).toBeNull();
    expect(screen.getByText('đã trừ hoàn 2.000.000 VND')).toBeInTheDocument();
    expect(screen.getAllByText('12.000.000 VND').length).toBeGreaterThan(0);
    const loss = screen.getAllByText('-42.000.000 VND');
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
