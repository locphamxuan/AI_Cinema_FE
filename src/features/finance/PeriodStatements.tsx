'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Empty, ErrorNote, Loading, Panel, StatusPill } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { financeService } from '@/services/financeService';
import type { SettlementPeriod } from '@/types/settlement';
import { AdjustmentModal } from './AdjustmentModal';
import { StatementMixChart } from './FinanceCharts';
import { StatementDetailModal } from './StatementDetailModal';
import { PAYMENT_STATUS, STATEMENT_STATUS, monthLabel } from './settlementLabels';
import { vnd } from './financeFormat';

/** The statements of one month, one per studio, with adjustments while the month is a draft. */
export function PeriodStatements({ period, onChanged }: { period: SettlementPeriod; onChanged: () => unknown }) {
  const statements = useResource(`statements:${period.period}`, () => financeService.statementsOf(period.period));
  const [open, setOpen] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const { busy, run } = useAction({ onStale: statements.reload });
  const draft = period.status === 'DRAFT';
  const changed = async () => {
    await statements.reload();
    await onChanged();
  };

  return (
    <Panel
      title={`Bảng kê ${monthLabel(period.period)}`}
      description={draft ? 'Bản nháp: tính lại hoặc điều chỉnh trước khi chốt. Hãng phim chưa thấy các bảng kê này.' : 'Đã chốt: Hãng phim có 7 ngày để xác nhận hoặc khiếu nại; quá hạn tự xác nhận.'}
      actions={
        draft && (
          <Button size="sm" variant="secondary" onClick={() => setAdjusting(true)}>
            Thêm điều chỉnh
          </Button>
        )
      }
    >
      {statements.error && <ErrorNote message={statements.error} onRetry={statements.reload} />}
      {statements.loading && !statements.data && <Loading />}
      {statements.data?.length === 0 && <Empty>Tháng này không có bảng kê nào.</Empty>}
      {!!statements.data?.length && <StatementMixChart statements={statements.data} />}
      {!!statements.data?.length && (
        <Table className="text-xs">
          <TableHeader>
            <TableRow>
              <TableHead>Bảng kê</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Gói Tháng</TableHead>
              <TableHead className="text-right">Mở khóa tập</TableHead>
              <TableHead className="text-right">Điều chỉnh</TableHead>
              <TableHead className="text-right">Tổng phải trả</TableHead>
              <TableHead>Thanh toán</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {statements.data.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <p className="font-medium">{s.studio?.name}</p>
                  <p className="text-muted-foreground">{s.number}</p>
                </TableCell>
                <TableCell>
                  <StatusPill {...STATEMENT_STATUS[s.status]} />
                  {!!s._count?.disputes && <p className="mt-1 text-destructive">{s._count.disputes} khiếu nại chờ trả lời</p>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{vnd(s.svodShareVnd)}</TableCell>
                <TableCell className="text-right tabular-nums">{vnd(s.tvodShareVnd)}</TableCell>
                <TableCell className="text-right tabular-nums">{vnd(s.adjustmentVnd)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{vnd(s.totalDueVnd)}</TableCell>
                <TableCell>
                  <StatusPill {...PAYMENT_STATUS[s.paymentStatus]} />
                </TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="secondary" onClick={() => setOpen(s.id)}>
                    Xem
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <StatementDetailModal statementId={open} onClose={() => setOpen(null)} onChanged={changed} />
      <AdjustmentModal
        key={adjusting ? 'open' : 'closed'}
        open={adjusting}
        period={period.period}
        busy={busy}
        onClose={() => setAdjusting(false)}
        onSubmit={async (input) => {
          if ((await run(() => financeService.addAdjustment(period.period, input), 'Đã thêm điều chỉnh')) !== null) {
            setAdjusting(false);
            await changed();
          }
        }}
      />
    </Panel>
  );
}
