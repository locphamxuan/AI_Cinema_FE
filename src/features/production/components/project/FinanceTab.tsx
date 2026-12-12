'use client';

import { useState } from 'react';
import { StatCard } from '@/components/data/StatCard';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { CommissionDetailModal } from '@/features/finance/CommissionDetailModal';
import { CommissionTable } from '@/features/finance/CommissionTable';
import { vnd } from '@/features/finance/financeFormat';
import { useResource } from '@/hooks/useResource';
import { financeService } from '@/services/financeService';
import type { FilmCommission } from '@/types/commission';
import { useProject } from './ProjectContext';

/**
 * RS-13: the money of the project, read-only for its Content Manager: episode-unlock revenue, cost, the studios'
 * commission and profit as the Admin's dashboard shows them, and the commission of each studio that delivered episodes.
 */
export function FinanceTab() {
  const { project } = useProject();
  const finance = useResource(`project-finance:${project.id}`, () => financeService.project(project.id));
  const [detail, setDetail] = useState<FilmCommission | null>(null);
  const film = finance.data?.film;

  return (
    <div className="space-y-5">
      {finance.error && <ErrorNote message={finance.error} onRetry={finance.reload} />}
      {finance.loading && !finance.data && <Loading />}
      {film && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Doanh thu mở khóa tập" value={vnd(film.revenueVnd)} note="Xu chính, đã trừ Xu hoàn" />
          <StatCard
            label="Chi phí sản xuất"
            value={vnd(film.productionCostVnd)}
            note={film.costEstimated ? 'Ngân sách dự kiến, chưa ký hợp đồng' : 'Theo hợp đồng đã ký'}
          />
          <StatCard label="Hoa hồng Hãng phim" value={vnd(film.commissionVnd)} note="Trên doanh thu mở khóa tập" />
          <StatCard
            label="Lợi nhuận"
            value={vnd(film.profitVnd)}
            noteTone={film.profitVnd < 0 ? 'bad' : film.profitVnd > 0 ? 'good' : 'muted'}
            note="Doanh thu − Chi phí − Hoa hồng"
          />
        </div>
      )}
      {finance.data && (
        <Panel title="Hoa hồng Hãng phim" description="Chỉ xem. Hoa hồng mỗi Hãng phim được hưởng trên doanh thu mở khóa tập của phim.">
          {finance.data.commissions.length === 0 ? (
            <Empty>Chưa có lượt mở khóa tập nào tính hoa hồng cho phim này.</Empty>
          ) : (
            <CommissionTable rows={finance.data.commissions} showFilm={false} onDetail={setDetail} />
          )}
        </Panel>
      )}
      {detail && <CommissionDetailModal ledger={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
