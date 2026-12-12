'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { productionService } from '@/services/productionService';
import type { CostLedger } from '@/types/cost';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { OPEN_PROJECT, isIn } from '../../lib/capabilities';
import { COST_ENTRY } from '../../lib/labels';
import { formatDateTime, formatVnd } from '@/lib/format';
import { MAX_CONTRACT_VND } from '@/services/contractService';
import { parseVnd } from '@/lib/vnd';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { useProject } from './ProjectContext';

/**
 * Production cost in VND (BR-45, BR-46): the budget the Admin set, what studios hold (the fee each brief offered,
 * or what a replaced studio kept) and what is left for a new fee. Studios are paid a fixed agreed fee, never a
 * share of revenue.
 */
export function CostTab() {
  const { project, caps, reload } = useProject();
  const ledger = useResource(`costs:${project.id}:${project.updatedAt}`, () => productionService.getCosts(project.id));
  const open = isIn(project.status, [...OPEN_PROJECT, 'UNDER_REVISION']);
  const refresh = async () => {
    await Promise.all([ledger.reload(), reload()]);
  };
  const summary = ledger.data ?? { ...project.cost, entries: [] };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2 space-y-5">
        <Panel title="Ngân sách sản xuất" description="Quản lý nội dung đặt khi lên ý tưởng. Giá trị hợp đồng trả cho Hãng phim một lần sau khi duyệt đủ các tập; hoa hồng mở khóa tập tính riêng.">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Figure label="Tổng ngân sách" value={summary.budgetVnd} tone="sky" />
            <Figure label="Đã cam kết với Hãng phim" value={summary.committedVnd} tone="slate" />
            <Figure label="Còn lại" value={summary.remainingVnd} tone="emerald" />
          </dl>
        </Panel>

        <Panel title="Lịch sử ngân sách" description="Mỗi lần đặt, cấp thêm hoặc điều chỉnh là một dòng mới; không sửa, không xoá dòng cũ.">
          {ledger.error && <ErrorNote message={ledger.error} onRetry={ledger.reload} />}
          {ledger.loading && !ledger.data && <Loading />}
          {ledger.data && <LedgerTable ledger={ledger.data} />}
        </Panel>

      </div>

      {caps.costAdjust && open && <BudgetForm funded={summary.budgetVnd > 0} committedVnd={summary.committedVnd} budgetVnd={summary.budgetVnd} onSaved={refresh} />}
    </div>
  );
}

const TONES = {
  sky: 'bg-primary/10 text-primary',
  slate: 'bg-muted/60 text-foreground',
  emerald: 'bg-success/10 text-success',
} as const;

function Figure({ label, value, tone }: { label: string; value: number; tone: keyof typeof TONES }) {
  return (
    <div className={`rounded-xl p-3 ${TONES[tone]}`}>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-lg font-bold">{formatVnd(value)}</dd>
    </div>
  );
}

function LedgerTable({ ledger }: { ledger: CostLedger }) {
  if (ledger.entries.length === 0) return <Empty>Quản lý nội dung chưa đặt ngân sách cho dự án.</Empty>;
  return (
    <table className="w-full text-xs">
      <thead className="text-muted-foreground text-left">
        <tr>
          <th className="py-2 font-medium">Loại</th>
          <th className="py-2 font-medium text-right">Số tiền</th>
          <th className="py-2 pl-4 font-medium">Lý do</th>
          <th className="py-2 font-medium hidden md:table-cell">Người ghi</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {ledger.entries.map((e) => (
          <tr key={e.id}>
            <td className="py-2 text-secondary-foreground">{COST_ENTRY[e.entryType]}</td>
            <td className={`py-2 text-right tabular-nums ${Number(e.amountVnd) < 0 ? 'text-destructive' : 'text-success'}`}>
              {Number(e.amountVnd) > 0 ? '+' : ''}
              {formatVnd(e.amountVnd)}
            </td>
            <td className="py-2 pl-4 text-muted-foreground">{e.reason ?? '-'}</td>
            <td className="py-2 hidden md:table-cell text-muted-foreground">
              {e.createdBy.fullName}
              <br />
              <span className="text-xs">{formatDateTime(e.createdAt)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The Content Manager sets the budget, later types a new one with a reason; it may not drop below what studios hold. */
function BudgetForm({
  funded,
  budgetVnd,
  committedVnd,
  onSaved,
}: {
  funded: boolean;
  budgetVnd: number;
  committedVnd: number;
  onSaved: () => Promise<void>;
}) {
  const { project } = useProject();
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useAction({ onStale: onSaved });
  // The Content Manager types the new budget; the ledger records the difference from the current one.
  const next = parseVnd(amount);
  const delta = next - budgetVnd;
  // Why the amount cannot be sent yet (BE AddCostEntryRequestDto and production-cost.service), or null.
  const amountProblem = !amount.trim()
    ? null
    : Number.isNaN(next) || next <= 0 || next > MAX_CONTRACT_VND
      ? `Ngân sách là bội số 1.000 ₫, lớn hơn 0 và tối đa ${formatVnd(MAX_CONTRACT_VND)}.`
      : funded && delta === 0
        ? 'Ngân sách mới đang bằng ngân sách hiện tại.'
        : next < committedVnd
          ? `Ngân sách mới không được thấp hơn phần đã cam kết với Hãng phim (${formatVnd(committedVnd)}).`
          : null;
  const valid = !!amount.trim() && !amountProblem && (!funded || reason.trim().length > 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid) setConfirming(true);
  };

  const save = async () => {
    const entry = funded
      ? { entryType: 'CORRECTION' as const, amountVnd: delta, reason: reason.trim() }
      : { entryType: 'BUDGET' as const, amountVnd: next, ...(reason.trim() ? { reason: reason.trim() } : {}) };
    if (await run(() => productionService.addCostEntry(project.id, entry), funded ? 'Đã điều chỉnh ngân sách' : 'Đã đặt ngân sách')) {
      setAmount('');
      setReason('');
      setConfirming(false);
      await onSaved();
    }
  };

  return (
    <Panel
      title={funded ? 'Điều chỉnh ngân sách' : 'Đặt ngân sách sản xuất'}
      description={funded ? `Nhập ngân sách mới; ngân sách hiện tại ${formatVnd(budgetVnd)}.` : 'Bội số 1.000 ₫.'}
    >
      <form onSubmit={submit} className="space-y-3">
        <FormField label={funded ? 'Ngân sách mới (₫)' : 'Ngân sách (₫)'} error={amountProblem} required>
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} required className={fieldInputClass} aria-label="Số tiền" />
        </FormField>
        {funded && amount.trim() && !amountProblem && (
          <p className="text-[11px] text-muted-foreground">
            Chênh lệch so với hiện tại: {delta > 0 ? '+' : ''}
            {formatVnd(delta)}
          </p>
        )}
        <FormField label={funded ? 'Lý do (bắt buộc)' : 'Ghi chú (không bắt buộc)'}>
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} className={fieldTextareaClass} />
        </FormField>
        <Button type="submit" className="w-full" disabled={!valid || busy}>
          {funded ? 'Ghi điều chỉnh' : 'Đặt ngân sách'}
        </Button>
      </form>
      <ConfirmModal
        open={confirming}
        tone="warning"
        title={funded ? 'Điều chỉnh ngân sách sản xuất' : 'Đặt ngân sách sản xuất'}
        description={project.title}
        details={[
          ...(funded ? [['Ngân sách hiện tại', formatVnd(budgetVnd)] as [string, string], ['Chênh lệch', `${delta > 0 ? '+' : ''}${formatVnd(delta)}`] as [string, string]] : []),
          ['Ngân sách mới', formatVnd(next)],
        ]}
        consequence="một dòng mới được ghi vào lịch sử ngân sách, không sửa hay xoá được."
        confirmLabel={funded ? 'Ghi điều chỉnh' : 'Đặt ngân sách'}
        busy={busy}
        onClose={() => setConfirming(false)}
        onConfirm={() => void save()}
      />
    </Panel>
  );
}
