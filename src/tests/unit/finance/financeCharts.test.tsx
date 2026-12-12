import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CommissionChart, FilmRevenueCharts, PlanRevenueChart } from '@/features/finance/FinanceCharts';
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
    expect(screen.getByText('12 tháng gần nhất có thanh toán, đã trừ các khoản hoàn.')).toBeInTheDocument();

    rerender(<PlanRevenueChart months={[]} />);
    expect(screen.getByText('Chưa có thanh toán gói Tháng nào.')).toBeInTheDocument();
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
