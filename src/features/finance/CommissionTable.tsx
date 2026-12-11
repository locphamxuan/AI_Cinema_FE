'use client';

import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import type { FilmCommission } from '@/types/commission';
import { vnd } from './financeFormat';

/** "20%", or "20% · 30%" when several contracts of the studio delivered episodes of the film. */
export const percentsLabel = (l: FilmCommission) => l.commissionPercents.map((p) => `${p}%`).join(' · ');

/**
 * One row per film and studio: unlocks, the commission, what was paid and what is still owed. A studio paid more than
 * refunds left it is owed nothing; the difference is taken off its next commission.
 */
export function CommissionTable({
  rows,
  showFilm = true,
  onDetail,
  onPay,
}: {
  rows: FilmCommission[];
  showFilm?: boolean;
  onDetail: (row: FilmCommission) => void;
  onPay?: (row: FilmCommission) => void;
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
          <TableHead className="text-right">Hoa hồng</TableHead>
          <TableHead className="text-right">Đã trả</TableHead>
          <TableHead className="text-right">Còn nợ</TableHead>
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
            <TableCell className="text-right tabular-nums">{vnd(l.commissionVnd)}</TableCell>
            <TableCell className="text-right tabular-nums">{vnd(l.paidVnd)}</TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {vnd(l.outstandingVnd)}
              {l.balanceVnd < 0 && <p className="font-normal text-warning">trả dư {vnd(-l.balanceVnd)}, trừ vào lần sau</p>}
            </TableCell>
            <TableCell className="text-right whitespace-nowrap">
              <Button size="sm" variant="ghost" onClick={() => onDetail(l)}>
                Chi tiết
              </Button>
              {onPay && l.outstandingVnd > 0 && (
                <Button size="sm" variant="secondary" onClick={() => onPay(l)}>
                  Ghi nhận thanh toán
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
