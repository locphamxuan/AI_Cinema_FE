'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { formatNumber } from '@/lib/format';

/** The API's ceiling on a price (SetCoinPriceRequestDto). */
export const MAX_COIN_PRICE = 1_000_000;

export interface PricedEpisode {
  id: string;
  coinPrice: number | null;
  isFreeForMember?: boolean | null;
}

/**
 * The Xu price of an episode on one line: price, "free for members", and the button that saves both. Ticking "free"
 * no longer saves on its own, so a released episode never loses its price by accident: the button sends either the
 * free flag or the new price. On a released episode the button reads "Cập nhật giá Xu".
 */
export function CoinPriceForm({
  episode,
  released,
  range,
  busy,
  onSavePrice,
  onSaveFree,
}: {
  episode: PricedEpisode;
  released: boolean;
  /** The Admin's price range; undefined while it loads. */
  range?: { min: number; max: number };
  busy: boolean;
  onSavePrice: (coinPrice: number) => Promise<boolean>;
  onSaveFree: () => Promise<boolean>;
}) {
  const wasFree = !!episode.isFreeForMember;
  const [price, setPrice] = useState(!wasFree && episode.coinPrice !== null ? String(episode.coinPrice) : '');
  const [free, setFree] = useState(wasFree);
  const value = Number(price);
  const valid = price !== '' && Number.isInteger(value) && value >= 0 && value <= MAX_COIN_PRICE;
  const outOfRange = valid && !!range && (value < range.min || value > range.max);
  const problem =
    free || price === '' ? null
    : !valid ? `Giá Xu phải là số nguyên từ 0 đến ${formatNumber(MAX_COIN_PRICE)}.`
    : outOfRange ? `Giá Xu phải trong khoảng Quản trị viên cho phép (${range!.min}–${range!.max}).`
    : null;
  const unchanged = free ? wasFree : !wasFree && value === episode.coinPrice;
  const ready = free || (valid && !outOfRange);
  const label = `Giá Xu${range ? ` (khoảng hợp lệ ${range.min}–${range.max})` : ''}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || unchanged) return;
    if (free) await onSaveFree();
    else await onSavePrice(value);
  };

  return (
    <form onSubmit={submit} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-xs font-medium text-foreground">{label}</span>
          <input
            type="number"
            min={0}
            max={MAX_COIN_PRICE}
            step={1}
            aria-label={label}
            aria-invalid={!!problem}
            value={free ? '' : price}
            disabled={free || busy}
            placeholder={free ? 'Miễn phí' : 'Nhập giá'}
            onChange={(e) => setPrice(e.target.value)}
            className={`${fieldInputClass} w-28 py-1.5`}
          />
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
          <input
            type="checkbox"
            checked={free}
            disabled={busy}
            onChange={(e) => setFree(e.target.checked)}
            className="rounded border-input text-primary focus:ring-primary/30"
          />
          <span className="text-xs text-secondary-foreground">Miễn phí cho thành viên chưa mua gói</span>
        </label>
        <Button type="submit" size="sm" disabled={busy || !ready || unchanged}>
          {released ? 'Cập nhật giá Xu' : 'Lưu giá'}
        </Button>
      </div>
      {problem && <p className="text-[11px] text-destructive">{problem}</p>}
    </form>
  );
}
