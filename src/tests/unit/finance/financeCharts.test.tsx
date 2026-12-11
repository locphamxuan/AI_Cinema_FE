import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FilmRevenueCharts, SettlementTrendChart, StatementMixChart } from '@/features/finance/FinanceCharts';
import type { FilmFinance, FilmFinanceReport } from '@/types/finance';
import type { SettlementPeriod, StatementSummary } from '@/types/settlement';

const film = (title: string, revenueVnd: number, episodeSalesVnd: number): FilmFinance => ({
  movieId: title, title, studioName: 'Studio Sen', createdAt: '2026-06-01T00:00:00Z', productionCostVnd: 100, episodeSalesVnd,
  refundedVnd: 0, revenueVnd, studioShareVnd: 10, profitVnd: revenueVnd - 110,
});

describe('finance charts', () => {
  it('splits the revenue between the Monthly plan and episode unlocks', () => {
    const films = [film('Mưa Sài Gòn', 3_000_000, 1_000_000), film('Bến Xưa', 1_000_000, 1_000_000)];
    const report = { totals: { revenueVnd: 4_000_000 }, films } as FilmFinanceReport;
    render(<FilmRevenueCharts report={report} />);

    expect(screen.getByText('Nguồn doanh thu')).toBeInTheDocument();
    expect(screen.getAllByText('2.000.000')).toHaveLength(2);
    expect(screen.getByText('6 phim doanh thu cao nhất')).toBeInTheDocument();
    expect(screen.getByText('Phần chia Hãng phim')).toBeInTheDocument();
  });

  it('counts the months it shows, at most twelve', () => {
    const periods = Array.from({ length: 14 }, (_, i) => ({ period: `2025-${String(i + 1).padStart(2, '0')}`, totalDueVnd: 1, paidVnd: 1 })) as SettlementPeriod[];
    render(<SettlementTrendChart periods={periods} />);

    expect(screen.getByText('12 tháng gần nhất đã tính.')).toBeInTheDocument();
    expect(screen.getByText('Phải trả')).toBeInTheDocument();
  });

  it('shows where a month of studio shares comes from, and nothing for an empty month', () => {
    const statement = (svodShareVnd: number, tvodShareVnd: number) => ({ svodShareVnd, tvodShareVnd }) as StatementSummary;
    const { rerender } = render(<StatementMixChart statements={[statement(600_000, 400_000)]} />);
    expect(screen.getByText('Từ gói Tháng')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();

    rerender(<StatementMixChart statements={[statement(0, 0)]} />);
    expect(screen.queryByText('Cơ cấu phần chia trong tháng')).toBeNull();
  });
});
