'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { useAction } from '@/hooks/useAction';
import { productionService } from '@/services/productionService';
import type { PlatformSettings } from '@/types/production';

/** Why a typed percentage would be refused, or null. */
function percentProblem(raw: string): string | null {
  const n = Number(raw);
  return raw.trim() === '' || !Number.isInteger(n) || n < 0 || n > 100 ? 'Nhập số nguyên từ 0 đến 100.' : null;
}

/**
 * The studio commission (11/12/2026): the percent of episode-unlock revenue a new contract prints. There is no
 * ceiling: the Content Manager and the studio may agree on another one, and a signed contract keeps its own.
 */
export function CommissionSettingsForm({ current, onSaved }: { current: PlatformSettings; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const { busy, run } = useAction();
  const value = draft ?? String(current.defaultCommissionPercent);
  const problem = percentProblem(value);
  const changed = draft !== null && Number(draft) !== current.defaultCommissionPercent;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const patch = { defaultCommissionPercent: Number(value) };
    if (await run(() => productionService.updatePlatformSettings(patch), 'Đã lưu tỷ lệ hoa hồng mặc định')) {
      setDraft(null);
      await onSaved();
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 text-xs">
      <p className="rounded-2xl border border-border bg-muted/40 p-3 leading-relaxed text-muted-foreground">
        Hãng phim được hưởng hoa hồng trên doanh thu mở khóa các tập mình giao (Xu chính, đã trừ Xu hoàn). Doanh thu gói
        Tháng thuộc về nền tảng, không tính hoa hồng. Tỷ lệ dưới đây được in sẵn trong hợp đồng mới; Quản lý nội dung và
        Hãng phim có thể thỏa thuận tỷ lệ hoa hồng khác ở mỗi vòng. Hợp đồng đã ký giữ nguyên tỷ lệ đã ký.
      </p>
      <fieldset className="space-y-3 rounded-2xl border border-border bg-muted/60 p-3">
        <legend className="px-1 font-semibold text-foreground">Hoa hồng mở khóa tập</legend>
        <label className="space-y-1">
          <span className="block font-semibold">Tỷ lệ mặc định trong hợp đồng mới</span>
          <span className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              aria-label="Tỷ lệ hoa hồng mặc định"
              value={value}
              onChange={(e) => setDraft(e.target.value)}
              className={`${fieldInputClass} w-24 py-1.5 text-right tabular-nums`}
            />
            <span className="text-muted-foreground">%</span>
          </span>
          {problem && (
            <span role="alert" className="block text-destructive">
              {problem}
            </span>
          )}
        </label>
      </fieldset>
      <div className="flex justify-end gap-3 border-t border-border pt-4">
        {changed && (
          <Button type="button" variant="secondary" onClick={() => setDraft(null)}>
            Huỷ thay đổi
          </Button>
        )}
        <Button type="submit" disabled={busy || !changed || Boolean(problem)}>
          {busy ? 'Đang lưu…' : 'Lưu tỷ lệ hoa hồng'}
        </Button>
      </div>
    </form>
  );
}
