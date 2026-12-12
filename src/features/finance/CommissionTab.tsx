'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { StatCard } from '@/components/data/StatCard';
import { DataPagination } from '@/components/data/DataPagination';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { fieldInputClass } from '@/components/ui/FormField';
import { useResource } from '@/hooks/useResource';
import { financeService } from '@/services/financeService';
import type { FilmCommission } from '@/types/commission';
import { CommissionDetailModal } from './CommissionDetailModal';
import { CommissionTable } from './CommissionTable';
import { CommissionChart } from './FinanceCharts';
import { pageOf, vnd } from './financeFormat';

const PAGE_SIZE = 20;

/**
 * What the studios earn on episode unlocks, per film and studio: it grows as members unlock the episodes a studio
 * delivered and shrinks with refunds. The system only shows what they earn; whether it was paid is tracked outside
 * (owner, 12/12/2026). The largest commissions come first.
 */
export function CommissionTab() {
  const ledgers = useResource('finance:commissions', financeService.commissions);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<FilmCommission | null>(null);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (ledgers.data ?? []).filter(
      (l) => !q || l.movieTitle.toLowerCase().includes(q) || l.studioName.toLowerCase().includes(q),
    );
    return [...list].sort((a, b) => b.commissionVnd - a.commissionVnd || a.movieTitle.localeCompare(b.movieTitle, 'vi'));
  }, [ledgers.data, search]);
  const all = ledgers.data ?? [];
  const sum = (pick: (l: FilmCommission) => number) => all.reduce((total, l) => total + pick(l), 0);

  return (
    <div className="space-y-5">
      {ledgers.error && <ErrorNote message={ledgers.error} onRetry={ledgers.reload} />}
      {ledgers.loading && !ledgers.data && <Loading />}
      {ledgers.data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label="Hoa hồng hãng phim được hưởng"
            value={vnd(sum((l) => l.commissionVnd))}
            note={`${all.length} phim · Hãng phim`}
          />
          <StatCard label="Doanh thu mở khóa tập" value={vnd(sum((l) => l.netVnd))} note="Xu chính, đã trừ Xu hoàn" />
          <StatCard label="Lượt mở khóa tập" value={sum((l) => l.unlockCount).toLocaleString('vi-VN')} note="Các tập do Hãng phim giao" />
        </div>
      )}
      {ledgers.data && <CommissionChart ledgers={ledgers.data} />}
      {ledgers.data && (
        <Panel
          title="Hoa hồng theo phim"
          description="Hoa hồng = (Xu chính mở khóa tập − Xu hoàn) × tỷ lệ trong hợp đồng của Hãng phim đã giao tập. Doanh thu gói Tháng không tính hoa hồng. Việc chi trả cho Hãng phim được theo dõi ngoài hệ thống."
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
            <Empty>{search ? 'Không có phim nào khớp tìm kiếm này.' : 'Chưa có lượt mở khóa tập nào tính hoa hồng.'}</Empty>
          ) : (
            <>
              <CommissionTable rows={pageOf(rows, page, PAGE_SIZE)} onDetail={setDetail} />
              <DataPagination
                page={page}
                totalPages={Math.max(1, Math.ceil(rows.length / PAGE_SIZE))}
                totalItems={rows.length}
                pageSize={PAGE_SIZE}
                unit="khoản"
                onChange={setPage}
              />
            </>
          )}
        </Panel>
      )}
      {detail && <CommissionDetailModal ledger={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
