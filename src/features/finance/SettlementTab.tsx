'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { Empty, ErrorNote, Loading, Panel, StatusPill } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/format';
import { financeService } from '@/services/financeService';
import type { SettlementPeriod } from '@/types/settlement';
import { SettlementTrendChart } from './FinanceCharts';
import { PeriodStatements } from './PeriodStatements';
import { PERIOD_STATUS, monthLabel, previousPeriod } from './settlementLabels';
import { vnd } from './financeFormat';

/**
 * Studio revenue sharing, month by month (RS-08): the job drafts last month's statements early each month; the Admin
 * works a month out again, checks and finalizes it, in order, and the studios then see their statements.
 */
export function SettlementTab() {
  const overview = useResource('finance:settlements', financeService.settlements);
  const [selected, setSelected] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState<SettlementPeriod | null>(null);
  const { busy, run } = useAction({ onStale: overview.reload });
  const data = overview.data;
  const lastMonth = data ? previousPeriod(data.currentPeriod) : null;
  const lastMonthOpen = data && lastMonth && !data.periods.some((p) => p.period === lastMonth);
  const current = data?.periods.find((p) => p.period === (selected ?? data.periods[0]?.period)) ?? null;

  const recalculate = async (period: string) => {
    const done = await run(() => financeService.recalculate(period), `Đã tính bảng kê ${monthLabel(period)}`);
    if (done !== null) {
      setSelected(period);
      await overview.reload();
    }
  };
  const finalize = async () => {
    if (!finalizing) return;
    if ((await run(() => financeService.finalize(finalizing.period), `Đã chốt ${monthLabel(finalizing.period)}`)) !== null) {
      setFinalizing(null);
      await overview.reload();
    }
  };

  return (
    <div className="space-y-5">
      {overview.error && <ErrorNote message={overview.error} onRetry={overview.reload} />}
      {overview.loading && !data && <Loading />}
      {data && data.periods.length > 0 && <SettlementTrendChart periods={data.periods} />}
      {data && (
        <Panel
          title="Quyết toán theo tháng"
          description="Phần chia của Hãng phim = doanh thu thuần × tỷ lệ trong hợp đồng đã ký. Chốt tháng theo thứ tự; bảng kê đã chốt không sửa, chênh lệch về sau vào kỳ kế tiếp."
          actions={
            lastMonthOpen && (
              <Button size="sm" disabled={busy} onClick={() => void recalculate(lastMonth)}>
                Tính {monthLabel(lastMonth)}
              </Button>
            )
          }
        >
          {data.periods.length === 0 ? (
            <Empty>Chưa có tháng nào được tính.</Empty>
          ) : (
            <Table className="text-xs">
              <TableHeader>
                <TableRow>
                  <TableHead>Tháng</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Số bảng kê</TableHead>
                  <TableHead className="text-right">Tổng phải trả</TableHead>
                  <TableHead className="text-right">Đã trả</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.periods.map((p) => (
                  <TableRow key={p.period} aria-selected={p === current} className={p === current ? 'bg-muted/60' : ''}>
                    <TableCell>
                      <button type="button" className="font-medium hover:underline" onClick={() => setSelected(p.period)}>
                        {monthLabel(p.period)}
                      </button>
                      <p className="text-muted-foreground">
                        {p.finalizedAt ? `Chốt ${formatDateTime(p.finalizedAt)}${p.finalizedBy ? ` · ${p.finalizedBy.fullName}` : ''}` : `Tính lúc ${formatDateTime(p.calculatedAt)}`}
                      </p>
                    </TableCell>
                    <TableCell>
                      <StatusPill {...PERIOD_STATUS[p.status]} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{p.statements}</TableCell>
                    <TableCell className="text-right tabular-nums">{vnd(p.totalDueVnd)}</TableCell>
                    <TableCell className="text-right tabular-nums">{vnd(p.paidVnd)}</TableCell>
                    <TableCell className="space-x-2 text-right whitespace-nowrap">
                      {p.status === 'DRAFT' && (
                        <>
                          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void recalculate(p.period)}>
                            Tính lại
                          </Button>
                          <Button size="sm" disabled={busy} onClick={() => setFinalizing(p)}>
                            Chốt
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}
      {current && <PeriodStatements key={current.period} period={current} onChanged={overview.reload} />}
      <ConfirmModal
        open={finalizing !== null}
        title={finalizing ? `Chốt ${monthLabel(finalizing.period)}` : 'Chốt tháng'}
        description="Các bảng kê được gửi cho Hãng phim; mỗi Hãng phim có 7 ngày để xác nhận hoặc khiếu nại."
        details={finalizing ? [['Số bảng kê', String(finalizing.statements)], ['Tổng phải trả', vnd(finalizing.totalDueVnd)]] : []}
        consequence="bảng kê đã chốt không sửa được nữa; chênh lệch phát sinh sau sẽ vào kỳ kế tiếp."
        confirmLabel="Chốt và gửi Hãng phim"
        busy={busy}
        onClose={() => setFinalizing(null)}
        onConfirm={() => void finalize()}
      />
    </div>
  );
}
