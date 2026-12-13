'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { StatCard } from '@/components/data/StatCard';
import { DataPagination } from '@/components/data/DataPagination';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { fieldInputClass } from '@/components/ui/FormField';
import { useResource } from '@/hooks/useResource';
import { financeService } from '@/services/financeService';
import { FilmRevenueCharts } from './FinanceCharts';
import { PlanRevenueChart } from './PlanRevenueChart';
import { FilmProfitTable, compare, type Sort, type SortKey } from './FilmProfitTable';
import { pageOf, vnd } from './financeFormat';

const PAGE_SIZE = 20;

/**
 * The platform's money (11/12/2026): the Monthly plan is its own revenue, month by month; each film earns from its
 * episode unlocks, less its production cost and its studios' commission.
 */
export function FilmProfitTab() {
  const report = useResource('finance:films', financeService.films);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>({ key: 'profitVnd', desc: true });
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (report.data?.films ?? []).filter((f) => !q || f.title.toLowerCase().includes(q) || f.studioName?.toLowerCase().includes(q));
    return [...list].sort((a, b) => compare(a, b, sort.key) * (sort.desc ? -1 : 1));
  }, [report.data, search, sort]);

  const data = report.data;
  const t = data?.totals;
  const toggle = (key: SortKey) => {
    setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== 'title' }));
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {report.error && <ErrorNote message={report.error} onRetry={report.reload} />}
      {report.loading && !data && <Loading />}
      {t && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Doanh thu gói Tháng" value={vnd(t.planRevenueVnd)} note="Thuộc về nền tảng, không chia Hãng phim" />
          <StatCard label="Doanh thu mở khóa tập" value={vnd(t.revenueVnd)} note="Đã trừ Xu hoàn khi tập bị gỡ" />
          <StatCard label="Chi phí sản xuất" value={vnd(t.productionCostVnd)} note={`${t.costedMovies} phim đã có chi phí`} />
          <StatCard label="Hoa hồng Hãng phim" value={vnd(t.commissionVnd)} note="Trên doanh thu mở khóa tập" />
          <StatCard
            label="Lợi nhuận nền tảng"
            value={vnd(t.platformProfitVnd)}
            noteTone={t.platformProfitVnd < 0 ? 'bad' : t.platformProfitVnd > 0 ? 'good' : 'muted'}
            note="Gói Tháng + lợi nhuận các phim"
          />
        </div>
      )}

      {data && <FilmRevenueCharts report={data} />}
      {data && <PlanRevenueChart months={data.planMonths} />}

      {data && (
        <Panel
          title="Lợi nhuận từng phim"
          description="Lợi nhuận = Doanh thu mở khóa tập − Chi phí sản xuất − Hoa hồng Hãng phim."
          actions={
            <div className="relative w-64">
              <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên phim hoặc hãng phim"
                aria-label="Tìm theo tên phim hoặc hãng phim"
                className={`${fieldInputClass} py-1.5 pl-8 text-xs`}
              />
            </div>
          }
        >
          {rows.length === 0 ? (
            <Empty>{search ? 'Không có phim nào khớp tìm kiếm này.' : 'Chưa có phim nào.'}</Empty>
          ) : (
            <>
              <FilmProfitTable rows={pageOf(rows, page, PAGE_SIZE)} sort={sort} onSort={toggle} />
              <DataPagination
                page={page}
                totalPages={Math.max(1, Math.ceil(rows.length / PAGE_SIZE))}
                totalItems={rows.length}
                pageSize={PAGE_SIZE}
                unit="phim"
                onChange={setPage}
              />
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
