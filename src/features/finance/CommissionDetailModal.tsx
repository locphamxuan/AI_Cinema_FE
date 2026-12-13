'use client';

import { Modal } from '@/components/ui/Modal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { episodeLabel, type FilmCommission } from '@/types/commission';
import { percentsLabel } from './CommissionTable';
import { vnd } from './financeFormat';

/** The basis of one film's commission, episode by episode. No member data. */
export function CommissionDetailModal({ ledger: l, onClose }: { ledger: FilmCommission; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={`Hoa hồng phim "${l.movieTitle}"`} subtitle={`${l.studioName} · ${percentsLabel(l)}`} maxWidth="max-w-3xl" tone="info">
      <div className="space-y-5 text-xs">
        <section className="space-y-2">
          <h3 className="font-semibold">Theo từng tập</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tập</TableHead>
                <TableHead className="text-right">Tỷ lệ</TableHead>
                <TableHead className="text-right">Lượt mở khóa</TableHead>
                <TableHead className="text-right">Xu chính đã trả</TableHead>
                <TableHead className="text-right">Đã hoàn</TableHead>
                <TableHead className="text-right">Hoa hồng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {l.episodes.map((e) => (
                <TableRow key={e.episodeId}>
                  <TableCell>
                    {episodeLabel(e)} · {e.episodeTitle}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{e.commissionPercent}%</TableCell>
                  <TableCell className="text-right tabular-nums">{e.unlockCount.toLocaleString('vi-VN')}</TableCell>
                  <TableCell className="text-right tabular-nums">{vnd(e.grossVnd)}</TableCell>
                  <TableCell className="text-right tabular-nums">{vnd(e.refundVnd)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{vnd(e.commissionVnd)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-muted-foreground">
            Hoa hồng = (Xu chính đã trả − đã hoàn) × tỷ lệ, làm tròn xuống tới đồng. Xu thưởng không tính.
          </p>
          <p className="text-right">
            Hoa hồng Hãng phim được hưởng: <span className="font-semibold">{vnd(l.commissionVnd)}</span>
          </p>
        </section>
      </div>
    </Modal>
  );
}
