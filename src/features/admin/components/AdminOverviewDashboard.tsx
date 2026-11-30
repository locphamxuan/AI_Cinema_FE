'use client';

import { useState } from 'react';
import { DonutChart } from '@/components/charts/DonutChart';
import { BarChart } from '@/components/charts/BarChart';
import { useResource } from '@/hooks/useResource';
import { addDays, formatNumber } from '@/lib/format';
import { billingAdminService } from '@/services/billingAdminService';
import { productionService } from '@/services/productionService';
import { loadOverviewCounts } from '../overviewCounts';
import { ErrorNote, Loading } from '@/components/data/ui';
import type { RevenueReport } from '@/types/billing';
import type { ProjectSummary } from '@/types/production';
import { PageHeader } from '@/components/data/PageHeader';
import { Tabs, TabsList, TabsTrigger } from '@/components/shadcn/tabs';
import { AdminOverviewKpis } from './AdminOverviewKpis';
import { OverviewChartCard } from './OverviewChartCard';

const today = () => new Date().toISOString().slice(0, 10);

const RANGES = [
  { key: '7d', label: '7 ngày qua', period: '7 ngày', days: -7 },
  { key: '30d', label: '30 ngày qua', period: '30 ngày', days: -30 },
  { key: '90d', label: '90 ngày qua', period: '90 ngày', days: -90 },
] as const;
type RangeKey = (typeof RANGES)[number]['key'];

/** Each entity keeps one hue of the dashboard palette on every chart: Coin chính violet, Coin thưởng amber… */
const HUE = { main: 'var(--viz-1)', bonus: 'var(--viz-2)', done: 'var(--viz-3)', member: 'var(--viz-4)', cancelled: 'var(--viz-5)' };

const endOfDay = (ymd: string) => `${ymd}T23:59:59.999Z`;
const shortTitle = (p: ProjectSummary, i: number) => {
  const title = p.title?.trim();
  if (!title) return `Dự án ${i + 1}`;
  return title.length > 14 ? `${title.slice(0, 12)}…` : title;
};

export function AdminOverviewDashboard() {
  const [selectedRange, setSelectedRange] = useState<RangeKey>('30d');
  const range = RANGES.find((r) => r.key === selectedRange) ?? RANGES[1];

  const toDate = today();
  const fromDate = addDays(toDate, range.days);
  // The period just before, of the same length, for the change shown on the revenue figures.
  const prevTo = addDays(fromDate, -1);
  const prevFrom = addDays(fromDate, range.days - 1);
  const rangeKey = `${selectedRange}:${fromDate}:${toDate}`;

  const revenueRes = useResource<RevenueReport>(`admin:overview:revenue:${rangeKey}`, () =>
    billingAdminService.revenue({ from: fromDate, to: endOfDay(toDate) }),
  );
  const previousRes = useResource<RevenueReport>(`admin:overview:revenue-prev:${rangeKey}`, () =>
    billingAdminService.revenue({ from: prevFrom, to: endOfDay(prevTo) }),
  );
  const projectsRes = useResource('admin:overview:projects', () => productionService.listProjects({ limit: 100 }));
  // Counts come from the API totals, so they stay right past the first page of projects or accounts.
  const countsRes = useResource('admin:overview:counts', loadOverviewCounts);

  const revenue = revenueRes.data;
  const projects = projectsRes.data?.data ?? [];
  const counts = countsRes.data;

  const projectDonutData = [
    { label: 'Đang sản xuất', value: counts?.projects.producing ?? 0, color: HUE.main },
    { label: 'Lên kế hoạch', value: counts?.projects.planning ?? 0, color: HUE.bonus },
    { label: 'Hoàn tất', value: counts?.projects.completed ?? 0, color: HUE.done },
    { label: 'Đã huỷ / dừng', value: counts?.projects.closed ?? 0, color: HUE.cancelled },
  ];

  const withEpisodes = projects.filter((p) => (p._count?.episodes ?? 0) > 0 || p.status === 'IN_PRODUCTION').slice(0, 6);

  const planBarSeries = [
    { name: 'Coin chính', color: HUE.main, values: revenue?.byPlan.map((p) => p.mainCoins) ?? [] },
    { name: 'Coin thưởng', color: HUE.bonus, values: revenue?.byPlan.map((p) => p.bonusCoins) ?? [] },
  ];

  const coinCompositionData = [
    { label: 'Coin chính', value: revenue?.totals.mainCoins ?? 0, color: HUE.main },
    { label: 'Coin thưởng', value: revenue?.totals.bonusCoins ?? 0, color: HUE.bonus },
  ];

  const roleDonutData = [
    { label: 'Thành viên (Khán giả)', value: counts?.accounts.members ?? 0, color: HUE.member },
    { label: 'Content Manager', value: counts?.accounts.managers ?? 0, color: HUE.main },
    { label: 'Quản trị & nhân viên', value: counts?.accounts.office ?? 0, color: HUE.bonus },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        title="Tổng quan hệ thống"
        description="Doanh thu gói thành viên, tiến độ sản xuất phim và tài khoản trên toàn nền tảng."
        actions={
          <Tabs value={selectedRange} onValueChange={(v) => setSelectedRange(v as RangeKey)}>
            <TabsList>
              {RANGES.map((r) => (
                <TabsTrigger key={r.key} value={r.key}>
                  {r.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      <AdminOverviewKpis
        revenue={revenue}
        previous={previousRes.data}
        periodLabel={range.period}
        projectCount={counts?.projects.total ?? 0}
        completedProjects={counts?.projects.completed ?? 0}
        accountCount={counts?.accounts.total ?? 0}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <OverviewChartCard
          className="lg:col-span-2"
          title="Doanh thu theo gói thành viên"
          description="Số Coin thu được từ từng gói thành viên trong khoảng thời gian đã chọn"
          link={{ href: '/admin/membership-plans?tab=reports', label: 'Chi tiết báo cáo' }}
        >
          {revenueRes.loading && !revenue && <Loading />}
          {revenueRes.error && <ErrorNote message={revenueRes.error} onRetry={revenueRes.reload} />}
          {revenue && <BarChart categories={revenue.byPlan.map((p) => p.plan.name)} series={planBarSeries} valueUnit="Coin" height={240} />}
        </OverviewChartCard>

        <OverviewChartCard title="Cơ cấu Coin thu được" description="Tỉ trọng giữa Coin chính (nạp tiền) và Coin thưởng (khuyến mãi)">
          {revenue && (
            <DonutChart data={coinCompositionData} centerLabel="tổng Coin" centerValue={formatNumber(revenue.totals.coins)} valueUnit="Coin" size={180} />
          )}
          <p className="mt-auto rounded-lg border border-projector/40 bg-projector/10 px-3 py-2 text-xs text-foreground">
            Coin thưởng tính vào chi phí quảng bá, chỉ có Coin chính là doanh thu thực.
          </p>
        </OverviewChartCard>
      </div>

      <OverviewChartCard
        title="Số tập phim theo dự án"
        description="Số tập đang sản xuất hoặc đã hoàn tất của các dự án gần đây"
        link={{ href: '/admin/projects', label: 'Quản lý dự án phim' }}
      >
        {projectsRes.loading && !projectsRes.data && <Loading />}
        {projectsRes.error && <ErrorNote message={projectsRes.error} onRetry={projectsRes.reload} />}
        {projectsRes.data &&
          (withEpisodes.length > 0 ? (
            <BarChart
              categories={withEpisodes.map(shortTitle)}
              series={[{ name: 'Số tập phim', color: HUE.done, values: withEpisodes.map((p) => p._count?.episodes ?? 0) }]}
              valueUnit="tập"
              height={220}
            />
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">Chưa có dự án nào có tập phim.</p>
          ))}
      </OverviewChartCard>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <OverviewChartCard
          title="Trạng thái dự án phim"
          description="Tỉ lệ dự án đang sản xuất, lên kế hoạch, hoàn tất và đã huỷ"
          link={{ href: '/admin/projects', label: 'Xem danh sách' }}
        >
          <DonutChart data={projectDonutData} centerLabel="dự án" centerValue={counts?.projects.total ?? 0} valueUnit="phim" size={180} />
        </OverviewChartCard>

        <OverviewChartCard
          title="Tài khoản theo vai trò"
          description="Khán giả, đội ngũ sáng tạo và quản trị trên nền tảng"
          link={{ href: '/admin/permissions?tab=accounts', label: 'Quản lý tài khoản' }}
        >
          {countsRes.error && <ErrorNote message={countsRes.error} onRetry={countsRes.reload} />}
          <DonutChart data={roleDonutData} centerLabel="tài khoản" centerValue={counts?.accounts.total ?? 0} valueUnit="tài khoản" size={180} />
        </OverviewChartCard>
      </div>
    </div>
  );
}
