'use client';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { formatDuration } from '@/lib/format';
import type { StatementLine } from '@/types/settlement';
import { vnd } from './financeFormat';

/** "Tập 3 · Tên tập", or the whole film for a Monthly-plan line. */
function what(line: StatementLine): string {
  return line.episode ? `Tập ${line.episode.episodeNumber} · ${line.episode.title}` : 'Cả phim';
}

/** How a line was worked out: unlocks for an episode, the watch-time share of the film's plan revenue for SVOD. */
function basis(line: StatementLine): string {
  if (line.source === 'TVOD') return `${line.unlockCount ?? 0} lượt mở khóa`;
  if (line.watchSeconds === null || line.totalWatchSeconds === null) return '—';
  return `${formatDuration(line.watchSeconds)} / ${formatDuration(line.totalWatchSeconds)} giờ xem của phim`;
}

/** The lines of a statement (RS-09): each film or episode, its basis, net revenue, rate and the studio share. */
export function StatementLines({ lines }: { lines: StatementLine[] }) {
  if (!lines.length) return <p className="text-sm text-muted-foreground">Không có doanh thu nào trong tháng này.</p>;
  return (
    <Table className="text-xs">
      <TableHeader>
        <TableRow>
          <TableHead>Phim</TableHead>
          <TableHead>Nguồn</TableHead>
          <TableHead>Cơ sở tính</TableHead>
          <TableHead className="text-right">Doanh thu thuần</TableHead>
          <TableHead className="text-right">Tỷ lệ</TableHead>
          <TableHead className="text-right">Phần Hãng phim</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lines.map((line) => (
          <TableRow key={line.id}>
            <TableCell className="max-w-56 whitespace-normal">
              <p className="font-medium">{line.movie.title}</p>
              <p className="text-muted-foreground">
                {what(line)} · HĐ {line.contract.contractNo}
              </p>
            </TableCell>
            <TableCell>{line.source === 'SVOD' ? 'Gói Tháng' : 'Mở khóa tập'}</TableCell>
            <TableCell className="whitespace-normal">{basis(line)}</TableCell>
            <TableCell className="text-right tabular-nums">
              {vnd(line.netVnd)}
              {line.refundVnd > 0 && <p className="text-muted-foreground">đã trừ hoàn {vnd(line.refundVnd)}</p>}
            </TableCell>
            <TableCell className="text-right tabular-nums">{line.sharePercent}%</TableCell>
            <TableCell className="text-right font-medium tabular-nums">{vnd(line.studioShareVnd)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
