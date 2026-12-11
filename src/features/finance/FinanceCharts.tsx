'use client';

import { BarChart } from '@/components/charts/BarChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { Panel } from '@/components/data/ui';
import type { FilmCommission } from '@/types/commission';
import type { FilmFinance, FilmFinanceReport, PlanMonth } from '@/types/finance';
import { vnd } from './financeFormat';

/**
 * The charts of the Admin's finance tab. Colour follows the meaning, the same in every chart: the Monthly plan in
 * chart-5, episode unlocks in chart-1, production cost in chart-2, the studios' commission (and what was paid of it)
 * in chart-3, what is still owed in chart-4. The tables next to each chart carry the exact figures.
 */
const PLAN = 'var(--chart-5)';
const UNLOCKS = 'var(--chart-1)';
const COST = 'var(--chart-2)';
const COMMISSION = 'var(--chart-3)';
const OWED = 'var(--chart-4)';

const TOP_FILMS = 6;
const MONTHS = 12;

const plain = (n: number) => `${n.toLocaleString('vi-VN')}`;
/** "T10/26": a month short enough for the axis. */
const shortMonth = (period: string) => `T${Number(period.slice(5))}/${period.slice(2, 4)}`;

/** Where the platform's revenue comes from, and the films that earn the most against their cost and commission. */
export function FilmRevenueCharts({ report }: { report: FilmFinanceReport }) {
  const { totals, films } = report;
  const top = [...films].sort((a, b) => b.revenueVnd - a.revenueVnd).slice(0, TOP_FILMS).filter((f) => f.revenueVnd > 0);
  const series = (pick: (f: FilmFinance) => number) => top.map(pick);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
      <Panel title="Nguồn doanh thu" description="Gói Tháng thuộc về nền tảng; mở khóa tập là doanh thu của từng phim." className="xl:col-span-2">
        <DonutChart
          valueUnit="VND"
          centerLabel="Tổng doanh thu (VND)"
          centerValue={compactVnd(totals.planRevenueVnd + totals.revenueVnd)}
          data={[
            { label: 'Gói Tháng', value: totals.planRevenueVnd, color: PLAN },
            { label: 'Mở khóa tập', value: totals.revenueVnd, color: UNLOCKS },
          ]}
        />
      </Panel>
      <Panel title={`${TOP_FILMS} phim doanh thu cao nhất`} description="Doanh thu mở khóa tập, chi phí sản xuất và hoa hồng Hãng phim." className="xl:col-span-3">
        {top.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">Chưa có phim nào có lượt mở khóa tập.</p>
        ) : (
          <BarChart
            categories={top.map((f) => f.title)}
            valueUnit="VND"
            formatValue={plain}
            series={[
              { name: 'Doanh thu', color: UNLOCKS, values: series((f) => f.revenueVnd) },
              { name: 'Chi phí sản xuất', color: COST, values: series((f) => f.productionCostVnd) },
              { name: 'Hoa hồng Hãng phim', color: COMMISSION, values: series((f) => f.commissionVnd) },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}

/** The platform's Monthly-plan revenue month by month: the last 12 months with payments, oldest first. */
export function PlanRevenueChart({ months }: { months: PlanMonth[] }) {
  const shown = [...months].sort((a, b) => a.period.localeCompare(b.period)).slice(-MONTHS);
  return (
    <Panel title="Doanh thu gói Tháng theo tháng" description={`${shown.length} tháng gần nhất có thanh toán, đã trừ các khoản hoàn.`}>
      {shown.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">Chưa có thanh toán gói Tháng nào.</p>
      ) : (
        <BarChart
          categories={shown.map((m) => shortMonth(m.period))}
          valueUnit="VND"
          formatValue={plain}
          series={[{ name: 'Gói Tháng', color: PLAN, values: shown.map((m) => m.revenueVnd) }]}
        />
      )}
    </Panel>
  );
}

/** The films whose studios earned the most commission: what was paid and what is still owed. */
export function CommissionChart({ ledgers }: { ledgers: FilmCommission[] }) {
  const top = [...ledgers].sort((a, b) => b.commissionVnd - a.commissionVnd).slice(0, TOP_FILMS).filter((l) => l.commissionVnd > 0);
  if (top.length === 0) return null;
  return (
    <Panel title={`${TOP_FILMS} khoản hoa hồng lớn nhất`} description="Phần đã trả và phần còn nợ Hãng phim của từng phim.">
      <BarChart
        categories={top.map((l) => `${l.movieTitle} · ${l.studioName}`)}
        valueUnit="VND"
        formatValue={plain}
        series={[
          { name: 'Đã trả', color: COMMISSION, values: top.map((l) => Math.min(l.paidVnd, l.commissionVnd)) },
          { name: 'Còn nợ', color: OWED, values: top.map((l) => l.outstandingVnd) },
        ]}
      />
    </Panel>
  );
}

const COMPACT = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

/** "1,5 Tr" in the middle of a ring, where the full "1.500.000 VND" does not fit; the legend keeps the exact figure. */
function compactVnd(n: number): string {
  return n === 0 ? vnd(0) : COMPACT.format(n);
}
