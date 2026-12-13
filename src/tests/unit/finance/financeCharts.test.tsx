import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { filterLabel, filterPlanMonths, planYears } from '@/features/finance/planMonthFilter';
import { CommissionChart, FilmRevenueCharts } from '@/features/finance/FinanceCharts';
import { PlanRevenueChart } from '@/features/finance/PlanRevenueChart';
import type { FilmCommission } from '@/types/commission';
import type { FilmFinance, FilmFinanceReport, PlanMonth } from '@/types/finance';

const film = (title: string, revenueVnd: number): FilmFinance => ({
  movieId: title, title, studioName: 'Studio Sen', createdAt: '2026-06-01T00:00:00Z', productionCostVnd: 100, costEstimated: false,
  grossSalesVnd: revenueVnd, refundedVnd: 0, revenueVnd, commissionVnd: 10, profitVnd: revenueVnd - 110,
});

describe('finance charts', () => {
  it('splits the revenue between the Monthly plan and episode unlocks', () => {
    const report = {
      totals: { planRevenueVnd: 2_000_000, revenueVnd: 4_000_000 },
      films: [film('Mưa Sài Gòn', 3_000_000), film('Bến Xưa', 1_000_000)],
    } as FilmFinanceReport;
    render(<FilmRevenueCharts report={report} />);

    expect(screen.getByText('Nguồn doanh thu')).toBeInTheDocument();
    expect(screen.getByText('Gói Tháng')).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getByText('6 phim doanh thu cao nhất')).toBeInTheDocument();
    expect(screen.getByText('Hoa hồng Hãng phim')).toBeInTheDocument();
  });

  it('says so when no film was unlocked yet', () => {
    render(<FilmRevenueCharts report={{ totals: { planRevenueVnd: 0, revenueVnd: 0 }, films: [film('A', 0)] } as FilmFinanceReport} />);
    expect(screen.getByText('Chưa có phim nào có lượt mở khóa tập.')).toBeInTheDocument();
  });

  it('shows the Monthly-plan revenue of the last twelve months at most', () => {
    const months: PlanMonth[] = Array.from({ length: 14 }, (_, i) => ({
      period: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
      revenueVnd: 1_000,
      payments: 1,
    }));
    const { rerender } = render(<PlanRevenueChart months={months} />);
    // 12 latest months with payments, no description line under the title (13/12/2026).
    expect(screen.getByRole('button', { name: 'Lọc theo tháng và năm: 12 tháng gần nhất' })).toBeInTheDocument();
    expect(screen.queryByText(/tháng gần nhất có thanh toán, đã trừ/)).toBeNull();

    rerender(<PlanRevenueChart months={[]} />);
    expect(screen.getByText('Chưa có thanh toán gói Tháng nào.')).toBeInTheDocument();
  });

  it('filters the Monthly-plan revenue by year and months in a dialog', async () => {
    const months: PlanMonth[] = [
      { period: '2025-12', revenueVnd: 500, payments: 1 },
      { period: '2026-03', revenueVnd: 900, payments: 2 },
    ];
    render(<PlanRevenueChart months={months} />);
    await userEvent.click(screen.getByRole('button', { name: /Lọc theo tháng và năm/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Lọc doanh thu gói Tháng' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Áp dụng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Lọc theo tháng và năm: 12 tháng gần nhất' })).toBeInTheDocument();
  });

  it('draws every month of the chosen span, an empty one at zero, and names the filter', () => {
    const months: PlanMonth[] = [
      { period: '2026-03', revenueVnd: 900, payments: 2 },
      { period: '2025-12', revenueVnd: 500, payments: 1 },
    ];
    expect(planYears(months)).toEqual([2026, 2025]);
    expect(filterPlanMonths(months, { year: null }).map((m) => m.period)).toEqual(['2025-12', '2026-03']);
    expect(filterPlanMonths(months, { year: 2026, from: 2, to: 4 })).toEqual([
      { period: '2026-02', revenueVnd: 0, payments: 0 },
      { period: '2026-03', revenueVnd: 900, payments: 2 },
      { period: '2026-04', revenueVnd: 0, payments: 0 },
    ]);
    expect(filterLabel({ year: 2026, from: 1, to: 12 })).toBe('Năm 2026');
    expect(filterLabel({ year: 2026, from: 3, to: 6 })).toBe('T3 – T6/2026');
    expect(filterLabel({ year: 2026, from: 5, to: 5 })).toBe('T5/2026');
  });

  it('compares each film\'s unlock revenue with the commission earned, never paid or owed, and shows nothing without one', () => {
    const ledger = (commissionVnd: number) =>
      ({ movieId: 'm1', movieTitle: 'Mưa', studioName: 'Sen', netVnd: commissionVnd * 4, commissionVnd }) as FilmCommission;
    const { rerender } = render(<CommissionChart ledgers={[ledger(500_000)]} />);
    expect(screen.getByText('Hoa hồng Hãng phim được hưởng')).toBeInTheDocument();
    expect(screen.getByText('Doanh thu mở khóa tập')).toBeInTheDocument();
    expect(screen.queryByText('Đã trả')).toBeNull();
    expect(screen.queryByText('Còn nợ')).toBeNull();

    rerender(<CommissionChart ledgers={[ledger(0)]} />);
    expect(screen.queryByText('6 khoản hoa hồng lớn nhất')).toBeNull();
  });
});
