'use client';

import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import type { FilmCommission } from '@/types/commission';
import { vnd } from './financeFormat';

/** "20%", or "20% · 30%" when several contracts of the studio delivered episodes of the film. */
export const percentsLabel = (l: FilmCommission) => l.commissionPercents.map((p) => `${p}%`).join(' · ');

/**
 * One row per film and studio: unlocks, the revenue they brought and the commission the studio earns on it. Whether
 * it was paid is tracked outside the system (owner, 12/12/2026).
 */
export function CommissionTable({
  rows,
  showFilm = true,
  onDetail,
}: {
  rows: FilmCommission[];
  showFilm?: boolean;
  onDetail: (row: FilmCommission) => void;
}) {
  return (
    <Table className="text-xs">
      <TableHeader>
        <TableRow>
          <TableHead>{showFilm ? 'Phim · Hãng phim' : 'Hãng phim'}</TableHead>
          <TableHead className="text-right">Tỷ lệ</TableHead>
          <TableHead className="text-right">Lượt mở khóa</TableHead>
          <TableHead className="text-right" title="Xu chính mở khóa tập, đã trừ Xu hoàn">
            Doanh thu mở khóa tập
          </TableHead>
          <TableHead className="text-right">Hoa hồng được hưởng</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((l) => (
          <TableRow key={`${l.movieId}:${l.studioId}`}>
            <TableCell className="max-w-64 whitespace-normal">
              <p className="font-medium">{showFilm ? l.movieTitle : l.studioName}</p>
              {showFilm && <p className="text-muted-foreground">{l.studioName}</p>}
            </TableCell>
            <TableCell className="text-right tabular-nums">{percentsLabel(l)}</TableCell>
            <TableCell className="text-right tabular-nums">{l.unlockCount.toLocaleString('vi-VN')}</TableCell>
            <TableCell className="text-right tabular-nums">
              {vnd(l.netVnd)}
              {l.refundVnd > 0 && <p className="text-muted-foreground">đã trừ hoàn {vnd(l.refundVnd)}</p>}
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">{vnd(l.commissionVnd)}</TableCell>
            <TableCell className="text-right whitespace-nowrap">
              <Button size="sm" variant="ghost" onClick={() => onDetail(l)}>
                Chi tiết
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
