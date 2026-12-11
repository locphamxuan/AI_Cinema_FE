'use client';

import { BarChart } from '@/components/charts/BarChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { Panel } from '@/components/data/ui';
import type { FilmFinance, FilmFinanceReport } from '@/types/finance';
import type { SettlementPeriod, StatementSummary } from '@/types/settlement';
import { vnd } from './financeFormat';

/**
 * The charts of the Admin's finance tab. Colour follows the meaning, the same in every chart: revenue (and what is
 * owed) in chart-1, production cost (and Monthly-plan shares) in chart-2, the studios' share (and what was paid) in
 * chart-3. The tables below each chart carry the exact figures.
 */
const REVENUE = 'var(--chart-1)';
const COST = 'var(--chart-2)';
const SHARE = 'var(--chart-3)';
const PLAN = 'var(--chart-1)';
const EPISODES = 'var(--chart-2)';

const TOP_FILMS = 6;
const MONTHS = 12;

const plain = (n: number) => `${n.toLocaleString('vi-VN')}`;
/** "T10/26": a month short enough for the axis. */
const shortMonth = (period: string) => `T${Number(period.slice(5))}/${period.slice(2, 4)}`;

/** Where the revenue comes from, and the films that earn the most against what they cost and pay their studios. */
export function FilmRevenueCharts({ report }: { report: FilmFinanceReport }) {
  const { totals, films } = report;
  const episodeSales = films.reduce((sum, f) => sum + f.episodeSalesVnd, 0);
  const top = [...films].sort((a, b) => b.revenueVnd - a.revenueVnd).slice(0, TOP_FILMS).filter((f) => f.revenueVnd > 0);
  const series = (pick: (f: FilmFinance) => number) => top.map(pick);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
      <Panel title="Nguồn doanh thu" description="Phần doanh thu gói Tháng chia về phim và Xu chính mở khóa tập." className="xl:col-span-2">
        <DonutChart
          valueUnit="VND"
          centerLabel="Tổng doanh thu (VND)"
          centerValue={compactVnd(totals.revenueVnd)}
          data={[
            { label: 'Gói Tháng', value: Math.max(0, totals.revenueVnd - episodeSales), color: PLAN },
            { label: 'Mở khóa tập', value: episodeSales, color: EPISODES },
          ]}
        />
      </Panel>
      <Panel title={`${TOP_FILMS} phim doanh thu cao nhất`} description="Doanh thu, phí sản xuất và phần chia Hãng phim của từng phim." className="xl:col-span-3">
        <BarChart
          categories={top.map((f) => f.title)}
          valueUnit="VND"
          formatValue={plain}
          series={[
            { name: 'Doanh thu', color: REVENUE, values: series((f) => f.revenueVnd) },
            { name: 'Phí sản xuất', color: COST, values: series((f) => f.productionCostVnd) },
            { name: 'Phần chia Hãng phim', color: SHARE, values: series((f) => f.studioShareVnd) },
          ]}
        />
      </Panel>
    </div>
  );
}

/** What the studios are owed month by month, against what was paid; the last 12 months worked out, oldest first. */
export function SettlementTrendChart({ periods }: { periods: SettlementPeriod[] }) {
  const months = [...periods].sort((a, b) => a.period.localeCompare(b.period)).slice(-MONTHS);
  return (
    <Panel title="Phải trả và đã trả Hãng phim theo tháng" description={`${months.length} tháng gần nhất đã tính.`}>
      <BarChart
        categories={months.map((p) => shortMonth(p.period))}
        valueUnit="VND"
        formatValue={plain}
        series={[
          { name: 'Phải trả', color: REVENUE, values: months.map((p) => p.totalDueVnd) },
          { name: 'Đã trả', color: SHARE, values: months.map((p) => p.paidVnd) },
        ]}
      />
    </Panel>
  );
}

/** What one month's studio shares come from: the Monthly plan (SVOD) or episode unlocks (TVOD). */
export function StatementMixChart({ statements }: { statements: StatementSummary[] }) {
  const svod = statements.reduce((sum, s) => sum + s.svodShareVnd, 0);
  const tvod = statements.reduce((sum, s) => sum + s.tvodShareVnd, 0);
  if (svod + tvod === 0) return null;
  return (
    <div className="mb-5 rounded-lg border border-border p-4">
      <p className="mb-3 text-sm font-medium">Cơ cấu phần chia trong tháng</p>
      <DonutChart
        size={168}
        thickness={20}
        valueUnit="VND"
        centerLabel="Phần chia (VND)"
        centerValue={compactVnd(svod + tvod)}
        data={[
          { label: 'Từ gói Tháng', value: svod, color: PLAN },
          { label: 'Từ mở khóa tập', value: tvod, color: EPISODES },
        ]}
      />
    </div>
  );
}

const COMPACT = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

/** "1,5 Tr" in the middle of a ring, where the full "1.500.000 VND" does not fit; the legend keeps the exact figure. */
function compactVnd(n: number): string {
  return n === 0 ? vnd(0) : COMPACT.format(n);
}
