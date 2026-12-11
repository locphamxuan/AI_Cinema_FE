'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { financeService } from '@/services/financeService';
import type { ContractFee } from '@/types/commission';
import { PaymentModal } from './PaymentForm';
import { vnd } from './financeFormat';

/**
 * The fixed production fee of each signed contract as one payable (RS-04): agreed, paid, still owed. A studio replaced
 * mid-production (BR-59) is owed only what the Admin entered as spent on it when replacing it.
 */
export function ContractFeesTab() {
  const fees = useResource('finance:contract-fees', financeService.contractFees);
  const [paying, setPaying] = useState<ContractFee | null>(null);
  const { busy, run } = useAction({ onStale: fees.reload });

  return (
    <Panel
      title="Phí sản xuất cố định"
      description="Mỗi hợp đồng đã ký theo dõi một khoản phí; hợp đồng in các đợt thanh toán như điều khoản pháp lý. Hãng phim bị thay chỉ được trả phần đã chi khi đổi Hãng phim."
    >
      {fees.error && <ErrorNote message={fees.error} onRetry={fees.reload} />}
      {fees.loading && !fees.data && <Loading />}
      {fees.data?.length === 0 && <Empty>Chưa có hợp đồng nào đã ký.</Empty>}
      {!!fees.data?.length && (
        <Table className="text-xs">
          <TableHeader>
            <TableRow>
              <TableHead>Phim</TableHead>
              <TableHead className="text-right">Hoa hồng</TableHead>
              <TableHead className="text-right">Phí đã ký</TableHead>
              <TableHead className="text-right">Phải trả</TableHead>
              <TableHead className="text-right">Đã trả</TableHead>
              <TableHead className="text-right">Còn phải trả</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {fees.data.map((f) => (
              <TableRow key={f.id}>
                <TableCell>
                  <p className="font-medium">{f.project.movie.title}</p>
                  <p className="text-muted-foreground">
                    {f.studio.name} · vòng {f.round}
                  </p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {f.commissionPercent === null ? 'Không có' : `${f.commissionPercent}%`}
                </TableCell>
                <TableCell className="text-right tabular-nums">{vnd(f.costVnd)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {vnd(f.payableVnd)}
                  {f.replaced && <p className="text-warning">Hãng phim đã bị thay</p>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{vnd(f.paidVnd)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{vnd(f.outstandingVnd)}</TableCell>
                <TableCell className="text-right">
                  {f.outstandingVnd > 0 && (
                    <Button size="sm" variant="secondary" onClick={() => setPaying(f)}>
                      Ghi nhận thanh toán
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {paying && (
        <PaymentModal
          key={paying.id}
          open
          title={`Phí sản xuất phim "${paying.project.movie.title}"`}
          owedVnd={paying.outstandingVnd}
          busy={busy}
          onClose={() => setPaying(null)}
          onSubmit={async (input) => {
            if ((await run(() => financeService.payContractFee(paying.id, input), 'Đã ghi nhận thanh toán')) !== null) {
              setPaying(null);
              await fees.reload();
            }
          }}
        />
      )}
    </Panel>
  );
}
