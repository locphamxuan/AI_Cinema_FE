'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { useResource } from '@/hooks/useResource';
import { formatVnd } from '@/lib/format';
import { parseVnd } from '@/lib/vnd';
import { MAX_CONTRACT_VND, contractService } from '@/services/contractService';
import type { Contract, ContractOffer } from '@/types/contract';

type Field = 'cost' | 'commission';

function percentProblem(text: string): string | null {
  const value = Number(text);
  return !text.trim() || !Number.isInteger(value) || value < 0 || value > 100 ? 'Nhập số nguyên từ 0 đến 100.' : null;
}

/**
 * The Content Manager's other offer (11/12/2026): the production cost and the studio's commission on episode unlocks,
 * negotiated together. It must change at least one of them; any commission from 0 to 100% may be offered.
 */
export function ContractOfferForm({
  contract: c,
  busy,
  onCancel,
  onSubmit,
}: {
  contract: Contract;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (offer: ContractOffer) => void;
}) {
  const preset = useResource(c.commissionPercent == null ? 'contract:default-commission' : null, contractService.defaultCommission);
  const current = c.commissionPercent ?? preset.data?.defaultCommissionPercent ?? null;
  const [edits, setEdits] = useState<Partial<Record<Field, string>>>({});
  const text = {
    cost: edits.cost ?? (c.costVnd !== null ? String(c.costVnd) : ''),
    commission: edits.commission ?? (current !== null ? String(current) : ''),
  };
  const offer: ContractOffer = { costVnd: parseVnd(text.cost), commissionPercent: Number(text.commission) };
  const costProblem = !(offer.costVnd > 0)
    ? 'Nhập số tiền dương, là bội số của 1.000 ₫ (ví dụ 120.000.000).'
    : offer.costVnd > MAX_CONTRACT_VND
      ? `Tối đa ${formatVnd(MAX_CONTRACT_VND)}.`
      : null;
  const problems = { cost: costProblem, commission: percentProblem(text.commission) };
  const same = offer.costVnd === c.costVnd && offer.commissionPercent === current;
  const ok = !problems.cost && !problems.commission && !same;
  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => setEdits((v) => ({ ...v, [field]: e.target.value }));

  return (
    <div className="space-y-3 border-t border-border bg-muted/30 px-4 py-4 text-sm">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Giá trị hợp đồng mới (₫)" hint="Bội số của 1.000 ₫." error={edits.cost === undefined ? null : problems.cost}>
          <input inputMode="numeric" value={text.cost} onChange={set('cost')} className={fieldInputClass} aria-label="Giá trị hợp đồng mới" />
        </FormField>
        <FormField
          label="Hoa hồng mở khóa tập (%)"
          hint="Phần Hãng phim nhận trên Xu chính thành viên trả để mở khóa tập, từ 0 đến 100%."
          error={edits.commission === undefined ? null : problems.commission}
        >
          <input
            inputMode="numeric"
            value={text.commission}
            onChange={set('commission')}
            className={fieldInputClass}
            aria-label="Hoa hồng mở khóa tập"
          />
        </FormField>
      </div>
      {same && Object.keys(edits).length > 0 && (
        <p className="text-xs text-warning">Đề xuất này giống vòng hiện tại; hãy bấm &quot;Đồng ý và ký&quot;.</p>
      )}
      {preset.error && <p className="text-xs text-destructive">{preset.error}</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Khi ký, hệ thống tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng vào ô Bên A của hợp đồng.
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={onCancel} disabled={busy}>
          Huỷ
        </Button>
        <Button type="button" size="sm" onClick={() => onSubmit(offer)} disabled={busy || !ok}>
          Gửi đề xuất cho Hãng phim
        </Button>
      </div>
    </div>
  );
}
