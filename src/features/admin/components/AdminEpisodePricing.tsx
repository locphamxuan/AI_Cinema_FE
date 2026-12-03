'use client';

import { CoinPriceForm } from '@/features/production/components/shared/CoinPriceForm';
import { useAction } from '@/hooks/useAction';
import { filmReportService } from '@/services/filmReportService';
import type { FilmEpisodeFigures } from '@/types/film-report';

/** The Admin reprices each episode of a movie from the film list; a released one shows "Cập nhật giá Xu". */
export function AdminEpisodePricing({
  episodes,
  range,
  onSaved,
}: {
  episodes: FilmEpisodeFigures[];
  range?: { min: number; max: number };
  onSaved: () => Promise<void>;
}) {
  const { busy, run } = useAction({ onStale: onSaved });
  const after = async (done: unknown) => {
    if (done) await onSaved();
    return !!done;
  };
  return (
    <section aria-label="Giá Xu từng tập" className="mt-3 space-y-2 border-t border-border pt-3">
      <p className="text-[11px] font-semibold text-secondary-foreground">Giá Xu từng tập</p>
      {episodes.map((e) => (
        <div key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-10">
          <span className="w-40 shrink-0 truncate text-[11px] font-medium text-foreground">
            Tập {e.episodeNumber}
            {e.title && e.title !== `Tập ${e.episodeNumber}` ? ` - ${e.title}` : ''}
          </span>
          <CoinPriceForm
            key={`${e.coinPrice}:${e.isFreeForMember}`}
            episode={e}
            released={e.status === 'PUBLISHED' || e.status === 'SCHEDULED'}
            range={range}
            busy={busy}
            onSavePrice={async (coinPrice) => after(await run(() => filmReportService.setPrice(e.id, coinPrice), 'Đã cập nhật giá Xu'))}
            onSaveFree={async () => after(await run(() => filmReportService.setFree(e.id), 'Tập miễn phí cho thành viên'))}
          />
        </div>
      ))}
    </section>
  );
}
