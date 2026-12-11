'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ErrorNote, Facts, Loading, StatusPill, TextPromptModal } from '@/components/data/ui';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatDateTime, formatDay } from '@/lib/format';
import { financeService } from '@/services/financeService';
import type { StatementDetail } from '@/types/settlement';
import { PaymentModal } from './PaymentForm';
import { StatementLines } from './StatementLines';
import { ADJUSTMENT_KIND, PAYMENT_STATUS, STATEMENT_STATUS, monthLabel } from './settlementLabels';
import { vnd } from './financeFormat';

/** A statement in full for the Admin: lines, adjustments, payments and disputes, with the actions its status allows. */
export function StatementDetailModal({ statementId, onClose, onChanged }: { statementId: string | null; onClose: () => void; onChanged: () => unknown }) {
  const detail = useResource(statementId ? `statement:${statementId}` : null, () => financeService.statement(statementId!));
  const [paying, setPaying] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const { busy, run } = useAction({ onStale: detail.reload });
  const s = detail.data;
  const changed = async () => {
    await detail.reload();
    await onChanged();
  };

  const removeAdjustment = async (id: string) => {
    if ((await run(() => financeService.removeAdjustment(id), 'Đã gỡ điều chỉnh')) !== null) await changed();
  };

  return (
    <Modal open={statementId !== null} onClose={onClose} title={s ? `Bảng kê ${s.number}` : 'Bảng kê'} subtitle={s ? `${s.studio.name} · ${monthLabel(s.period)}` : undefined} maxWidth="max-w-4xl">
      <div className="space-y-5 overflow-y-auto">
        {detail.error && <ErrorNote message={detail.error} onRetry={detail.reload} />}
        {detail.loading && !s && <Loading />}
        {s && (
          <>
            <div className="flex flex-wrap gap-2">
              <StatusPill {...STATEMENT_STATUS[s.status]} />
              <StatusPill {...PAYMENT_STATUS[s.paymentStatus]} />
            </div>
            <Facts items={facts(s)} />
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Chi tiết doanh thu</h3>
              <StatementLines lines={s.lines} />
            </section>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Điều chỉnh</h3>
              {s.adjustments.length === 0 && <p className="text-sm text-muted-foreground">Không có điều chỉnh.</p>}
              <ul className="space-y-1.5 text-sm">
                {s.adjustments.map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2">
                    <div>
                      <p className="font-medium">
                        {ADJUSTMENT_KIND[a.kind]}: {vnd(a.amountVnd)}
                      </p>
                      <p className="text-muted-foreground">{a.reason}</p>
                    </div>
                    {s.status === 'DRAFT' && a.kind === 'MANUAL' && (
                      <Button size="sm" variant="ghost" aria-label="Gỡ điều chỉnh" disabled={busy} onClick={() => void removeAdjustment(a.id)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Thanh toán</h3>
                {s.status !== 'DRAFT' && s.status !== 'DISPUTED' && s.outstandingVnd > 0 && (
                  <Button size="sm" onClick={() => setPaying(true)}>
                    Ghi nhận thanh toán
                  </Button>
                )}
              </div>
              {s.payments.length === 0 && <p className="text-sm text-muted-foreground">Chưa ghi nhận thanh toán nào.</p>}
              <ul className="space-y-1 text-sm">
                {s.payments.map((p) => (
                  <li key={p.id}>
                    {formatDay(p.paidOn)} · {vnd(p.amountVnd)} · {p.method} · mã {p.reference}
                  </li>
                ))}
              </ul>
            </section>
            {s.disputes.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Khiếu nại</h3>
                {s.disputes.map((d) => (
                  <div key={d.id} className="space-y-1 rounded-lg bg-muted/60 px-3 py-2 text-sm">
                    <p>
                      <span className="font-medium">{d.raisedBy.fullName}</span> · {formatDateTime(d.createdAt)}: {d.reason}
                    </p>
                    {d.response && <p className="text-muted-foreground">Trả lời: {d.response}</p>}
                    {d.status === 'OPEN' && (
                      <Button size="sm" variant="secondary" onClick={() => setResolving(d.id)}>
                        Trả lời khiếu nại
                      </Button>
                    )}
                  </div>
                ))}
              </section>
            )}
            <PaymentModal
              key={`${s.id}:${s.outstandingVnd}`}
              open={paying}
              title={`Thanh toán bảng kê ${s.number}`}
              owedVnd={s.outstandingVnd}
              busy={busy}
              onClose={() => setPaying(false)}
              onSubmit={async (input) => {
                if ((await run(() => financeService.payStatement(s.id, input), 'Đã ghi nhận thanh toán')) !== null) {
                  setPaying(false);
                  await changed();
                }
              }}
            />
            <TextPromptModal
              open={resolving !== null}
              title="Trả lời khiếu nại"
              subtitle="Bảng kê trở về chờ Hãng phim xác nhận; khoản chênh lệch (nếu có) thêm bằng điều chỉnh ở kỳ sau."
              label="Nội dung trả lời"
              confirmLabel="Gửi trả lời"
              busy={busy}
              onClose={() => setResolving(null)}
              onConfirm={async (response) => {
                if ((await run(() => financeService.resolveDispute(resolving!, response), 'Đã trả lời khiếu nại')) !== null) {
                  setResolving(null);
                  await changed();
                }
              }}
            />
          </>
        )}
      </div>
    </Modal>
  );
}

function facts(s: StatementDetail): [string, string][] {
  return [
    ['Chia gói Tháng', vnd(s.svodShareVnd)],
    ['Chia mở khóa tập', vnd(s.tvodShareVnd)],
    ['Điều chỉnh', vnd(s.adjustmentVnd)],
    ['Tổng phải trả', vnd(s.totalDueVnd)],
    ['Đã trả', vnd(s.paidVnd)],
    ['Còn phải trả', vnd(s.outstandingVnd)],
    ['Hạn xác nhận', s.acknowledgeBy ? formatDateTime(s.acknowledgeBy) : '—'],
    ['Xác nhận lúc', s.acknowledgedAt ? formatDateTime(s.acknowledgedAt) : '—'],
  ];
}
