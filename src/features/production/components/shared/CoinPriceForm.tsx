'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { formatNumber } from '@/lib/format';

/** The API's ceiling on a price (SetCoinPriceRequestDto). */
const MAX_COIN_PRICE = 1_000_000;

export interface PricedEpisode {
  id: string;
  coinPrice: number | null;
}

/**
 * The Xu price of an episode on one line, with the button that saves it. Every episode is paid (14/12/2026): the price
 * is a whole number of at least 1 Xu inside the Admin's range. On a released episode the button reads "Cập nhật giá Xu".
 */
export function CoinPriceForm({
  episode,
  released,
  range,
  busy,
  onSavePrice,
}: {
  episode: PricedEpisode;
  released: boolean;
  /** The Admin's price range; undefined while it loads. */
  range?: { min: number; max: number };
  busy: boolean;
  onSavePrice: (coinPrice: number) => Promise<boolean>;
}) {
  const [price, setPrice] = useState(episode.coinPrice ? String(episode.coinPrice) : '');
  const value = Number(price);
  const valid = price !== '' && Number.isInteger(value) && value >= 1 && value <= MAX_COIN_PRICE;
  const outOfRange = valid && !!range && (value < range.min || value > range.max);
  const problem =
    price === '' ? null
    : !valid ? `Giá Xu phải là số nguyên từ 1 đến ${formatNumber(MAX_COIN_PRICE)}.`
    : outOfRange ? `Giá Xu phải trong khoảng Quản trị viên cho phép (${range!.min}–${range!.max}).`
    : null;
  const unchanged = value === episode.coinPrice;
  const ready = valid && !outOfRange;
  const label = `Giá Xu${range ? ` (khoảng hợp lệ ${range.min}–${range.max})` : ''}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || unchanged) return;
    await onSavePrice(value);
  };

  return (
    <form onSubmit={submit} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 whitespace-nowrap">
          <span className="text-xs font-medium text-foreground">{label}</span>
          <input
            type="number"
            min={1}
            max={MAX_COIN_PRICE}
            step={1}
            aria-label={label}
            aria-invalid={!!problem}
            value={price}
            disabled={busy}
            placeholder="Nhập giá"
            onChange={(e) => setPrice(e.target.value)}
            className={`${fieldInputClass} w-28 py-1.5`}
          />
        </label>
        <Button type="submit" size="sm" disabled={busy || !ready || unchanged}>
          {released ? 'Cập nhật giá Xu' : 'Lưu giá'}
        </Button>
      </div>
      {problem && <p className="text-[11px] text-destructive">{problem}</p>}
    </form>
  );
}
