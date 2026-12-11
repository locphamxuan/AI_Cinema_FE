'use client';

import { Modal } from '@/components/ui/Modal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import type { FilmCommission } from '@/types/commission';
import { percentsLabel } from './CommissionTable';
import { day, vnd } from './financeFormat';

/** The basis of one film's commission, episode by episode, and every payment recorded against it. No member data. */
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
                    Tập {e.episodeNumber} · {e.episodeTitle}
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
        </section>
        <section className="space-y-2">
          <h3 className="font-semibold">Các lần thanh toán</h3>
          {l.payments.length === 0 ? (
            <p className="text-muted-foreground">Chưa ghi nhận lần thanh toán nào.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {l.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    {day(p.paidOn)} · {p.method} · mã {p.reference}
                    {p.note && <span className="text-muted-foreground"> · {p.note}</span>}
                  </span>
                  <span className="font-medium tabular-nums">{vnd(p.amountVnd)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-right">
            Hoa hồng {vnd(l.commissionVnd)} − đã trả {vnd(l.paidVnd)} = <span className="font-semibold">còn nợ {vnd(l.outstandingVnd)}</span>
          </p>
        </section>
      </div>
    </Modal>
  );
}
