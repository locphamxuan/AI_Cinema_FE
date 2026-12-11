'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { useResource } from '@/hooks/useResource';
import { formatVnd } from '@/lib/format';
import { parseVnd } from '@/lib/vnd';
import { MAX_CONTRACT_VND, contractService } from '@/services/contractService';
import type { Contract, ContractOffer, ShareLimits } from '@/types/contract';

type Field = 'cost' | 'svod' | 'tvod';

/** The shares of the round, or the defaults a template prints while it has none. */
function currentShares(c: Contract, limits: ShareLimits | null) {
  return {
    svodSharePercent: c.svodSharePercent ?? limits?.defaults.svodSharePercent ?? 0,
    tvodSharePercent: c.tvodSharePercent ?? limits?.defaults.tvodSharePercent ?? 0,
  };
}

function percentProblem(text: string, max: number | undefined): string | null {
  const value = Number(text);
  if (!text.trim() || !Number.isInteger(value) || value < 0) return 'Nhập số nguyên từ 0.';
  if (max !== undefined && value > max) return `Tối đa ${max}% theo cài đặt của Admin.`;
  return null;
}

/**
 * The Content Manager's other offer (11/12/2026): the production cost and the studio's revenue shares, negotiated
 * together. It must change at least one of them and stay within the ceilings the Admin set.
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
  const limits = useResource('contract:share-limits', contractService.shareLimits);
  const now = currentShares(c, limits.data);
  const [edits, setEdits] = useState<Partial<Record<Field, string>>>({});
  const text = {
    cost: edits.cost ?? (c.costVnd !== null ? String(c.costVnd) : ''),
    svod: edits.svod ?? String(now.svodSharePercent),
    tvod: edits.tvod ?? String(now.tvodSharePercent),
  };
  const offer: ContractOffer = {
    costVnd: parseVnd(text.cost),
    svodSharePercent: Number(text.svod),
    tvodSharePercent: Number(text.tvod),
  };
  const costProblem = !(offer.costVnd > 0)
    ? 'Nhập số tiền dương, là bội số của 1.000 ₫ (ví dụ 120.000.000).'
    : offer.costVnd > MAX_CONTRACT_VND
      ? `Tối đa ${formatVnd(MAX_CONTRACT_VND)}.`
      : null;
  const problems = {
    cost: costProblem,
    svod: percentProblem(text.svod, limits.data?.max.svodSharePercent),
    tvod: percentProblem(text.tvod, limits.data?.max.tvodSharePercent),
  };
  const same =
    offer.costVnd === c.costVnd &&
    offer.svodSharePercent === now.svodSharePercent &&
    offer.tvodSharePercent === now.tvodSharePercent;
  const ok = !problems.cost && !problems.svod && !problems.tvod && !same && Boolean(limits.data);
  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => setEdits((v) => ({ ...v, [field]: e.target.value }));

  return (
    <div className="space-y-2.5 border-t border-border pt-2.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <FormField label="Giá mới (₫)" hint="Bội số của 1.000 ₫." error={edits.cost === undefined ? null : problems.cost}>
          <input inputMode="numeric" value={text.cost} onChange={set('cost')} className={fieldInputClass} aria-label="Giá mới" />
        </FormField>
        <FormField
          label="Chia gói Tháng (%)"
          hint={limits.data ? `Từ 0 đến ${limits.data.max.svodSharePercent}%.` : undefined}
          error={edits.svod === undefined ? null : problems.svod}
        >
          <input inputMode="numeric" value={text.svod} onChange={set('svod')} className={fieldInputClass} aria-label="Chia gói Tháng" />
        </FormField>
        <FormField
          label="Chia mở khóa tập (%)"
          hint={limits.data ? `Từ 0 đến ${limits.data.max.tvodSharePercent}%.` : undefined}
          error={edits.tvod === undefined ? null : problems.tvod}
        >
          <input inputMode="numeric" value={text.tvod} onChange={set('tvod')} className={fieldInputClass} aria-label="Chia mở khóa tập" />
        </FormField>
      </div>
      {same && Object.keys(edits).length > 0 && (
        <p className="text-warning">Đề xuất này giống vòng hiện tại; hãy bấm &quot;Đồng ý và ký&quot;.</p>
      )}
      {limits.error && <p className="text-destructive">{limits.error}</p>}
      <p className="text-muted-foreground">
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
