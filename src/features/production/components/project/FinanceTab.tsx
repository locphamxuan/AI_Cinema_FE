'use client';

import { StatCard } from '@/components/data/StatCard';
import { Empty, ErrorNote, Loading, Panel, StatusPill } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { vnd } from '@/features/finance/financeFormat';
import { STATEMENT_STATUS, monthLabel } from '@/features/finance/settlementLabels';
import { useResource } from '@/hooks/useResource';
import { financeService } from '@/services/financeService';
import { useProject } from './ProjectContext';

/**
 * RS-13: the money of the project, read-only for its Content Manager: revenue, production cost, the studio's share
 * and profit as the Admin's dashboard shows them, and the studio's share month by month with each statement's status.
 */
export function FinanceTab() {
  const { project } = useProject();
  const finance = useResource(`project-finance:${project.id}`, () => financeService.project(project.id));
  const film = finance.data?.film;

  return (
    <div className="space-y-5">
      {finance.error && <ErrorNote message={finance.error} onRetry={finance.reload} />}
      {finance.loading && !finance.data && <Loading />}
      {film && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Tổng doanh thu" value={vnd(film.revenueVnd)} note="Mở khóa tập và phần gói Tháng của phim" />
          <StatCard label="Phí sản xuất" value={vnd(film.productionCostVnd)} />
          <StatCard label="Phần chia Hãng phim" value={vnd(film.studioShareVnd)} note="Theo các bảng kê đã chốt" />
          <StatCard
            label="Lợi nhuận"
            value={vnd(film.profitVnd)}
            noteTone={film.profitVnd < 0 ? 'bad' : film.profitVnd > 0 ? 'good' : 'muted'}
            note="Doanh thu − Phí sản xuất − Phần chia Hãng phim"
          />
        </div>
      )}
      {finance.data && (
        <Panel title="Phần chia Hãng phim theo tháng" description="Chỉ xem. Admin tính, chốt bảng kê và ghi nhận thanh toán.">
          {finance.data.months.length === 0 ? (
            <Empty>Chưa có bảng kê nào cho phim này.</Empty>
          ) : (
            <Table className="text-xs">
              <TableHeader>
                <TableRow>
                  <TableHead>Tháng</TableHead>
                  <TableHead>Hãng phim</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Doanh thu gói Tháng</TableHead>
                  <TableHead className="text-right">Doanh thu mở khóa tập</TableHead>
                  <TableHead className="text-right">Phần Hãng phim</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {finance.data.months.map((m) => (
                  <TableRow key={`${m.period}:${m.statementNumber}`}>
                    <TableCell>
                      <p className="font-medium">{monthLabel(m.period)}</p>
                      <p className="text-muted-foreground">{m.statementNumber}</p>
                    </TableCell>
                    <TableCell>{m.studioName}</TableCell>
                    <TableCell>
                      <StatusPill {...STATEMENT_STATUS[m.status]} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{vnd(m.svodNetVnd)}</TableCell>
                    <TableCell className="text-right tabular-nums">{vnd(m.tvodNetVnd)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{vnd(m.studioShareVnd)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}
    </div>
  );
}
