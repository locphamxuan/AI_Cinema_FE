'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { useAction } from '@/hooks/useAction';
import { productionService } from '@/services/productionService';
import type { PlatformSettings } from '@/types/production';

type Field = 'defaultSvodSharePercent' | 'defaultTvodSharePercent' | 'maxSvodSharePercent' | 'maxTvodSharePercent';

const ROWS: { source: string; hint: string; preset: Field; max: Field }[] = [
  {
    source: 'Gói Tháng (SVOD)',
    hint: 'Phần doanh thu gói Tháng đã phân bổ cho phim (theo giờ xem) được chia cho Hãng phim.',
    preset: 'defaultSvodSharePercent',
    max: 'maxSvodSharePercent',
  },
  {
    source: 'Mở khóa tập (TVOD)',
    hint: 'Phần Xu chính thành viên trả để mở khóa tập (đã trừ hoàn) được chia cho Hãng phim.',
    preset: 'defaultTvodSharePercent',
    max: 'maxTvodSharePercent',
  },
];

/** Why a typed percentage would be refused, or null. */
function percentProblem(raw: string): string | null {
  const n = Number(raw);
  return raw.trim() === '' || !Number.isInteger(n) || n < 0 || n > 100 ? 'Nhập số nguyên từ 0 đến 100.' : null;
}

/**
 * The studio revenue shares (11/12/2026): what a new contract prints by default and the ceiling an offer of the
 * Content Manager or the studio may not pass. Signed contracts keep the rates they were signed with.
 */
export function RevenueShareSettingsForm({ current, onSaved }: { current: PlatformSettings; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const { busy, run } = useAction();
  const value = (key: Field) => draft[key] ?? String(current[key]);
  const fields = ROWS.flatMap((r) => [r.preset, r.max]);
  const changed = fields.filter((key) => draft[key] !== undefined && Number(draft[key]) !== current[key]);
  const invalid = fields.some((key) => percentProblem(value(key)));
  const aboveCeiling = ROWS.filter((r) => Number(value(r.preset)) > Number(value(r.max)));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const patch = Object.fromEntries(changed.map((key) => [key, Number(value(key))])) as Partial<PlatformSettings>;
    if (await run(() => productionService.updatePlatformSettings(patch), 'Đã lưu tỷ lệ chia doanh thu')) {
      setDraft({});
      await onSaved();
    }
  };

  const input = (key: Field, label: string) => (
    <label className="space-y-1">
      <span className="block font-semibold">{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={100}
          step={1}
          aria-label={label}
          value={value(key)}
          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          className={`${fieldInputClass} w-24 py-1.5 text-right tabular-nums`}
        />
        <span className="text-muted-foreground">%</span>
      </span>
      {percentProblem(value(key)) && (
        <span role="alert" className="block text-destructive">
          {percentProblem(value(key))}
        </span>
      )}
    </label>
  );

  return (
    <form onSubmit={save} className="space-y-4 text-xs">
      <p className="rounded-2xl border border-border bg-muted/40 p-3 leading-relaxed text-muted-foreground">
        Tỷ lệ mặc định được in sẵn trong hợp đồng mới. Quản lý nội dung và Hãng phim đàm phán tỷ lệ cùng giá ở mỗi vòng,
        trong khoảng từ 0 đến mức trần. Hợp đồng đã ký giữ nguyên tỷ lệ đã ký.
      </p>
      {ROWS.map((r) => (
        <fieldset key={r.source} className="space-y-3 rounded-2xl border border-border bg-muted/60 p-3">
          <legend className="px-1 font-semibold text-foreground">{r.source}</legend>
          <p className="text-muted-foreground">{r.hint}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {input(r.preset, `Mặc định ${r.source}`)}
            {input(r.max, `Mức trần ${r.source}`)}
          </div>
        </fieldset>
      ))}
      {aboveCeiling.map((r) => (
        <p key={r.source} className="text-destructive">
          Tỷ lệ mặc định {r.source} không được lớn hơn mức trần.
        </p>
      ))}
      <div className="flex justify-end gap-3 border-t border-border pt-4">
        {changed.length > 0 && (
          <Button type="button" variant="secondary" onClick={() => setDraft({})}>
            Huỷ thay đổi
          </Button>
        )}
        <Button type="submit" disabled={busy || changed.length === 0 || invalid || aboveCeiling.length > 0}>
          {busy ? 'Đang lưu…' : 'Lưu tỷ lệ chia'}
        </Button>
      </div>
    </form>
  );
}
