'use client';

import { productionService } from '@/services/productionService';
import { useResource } from '@/hooks/useResource';
import type { Genre } from '@/types/production';

const MAX_GENRES = 5;

/**
 * Toggle chips over the active genre catalog; at most MAX_GENRES (BR-12). Only the Admin adds genres, on the Thể loại
 * page; whoever creates a project picks from the list. `current` is what the film already has: a
 * genre the Admin archived since stays on the film, shown as "ngừng dùng", and can only be taken off.
 */
export function GenrePicker({
  value,
  onChange,
  current = [],
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  current?: Genre[];
}) {
  const genres = useResource('genres', productionService.listGenres);

  if (genres.loading && !genres.data) return <p className="text-xs text-muted-foreground">Đang tải thể loại…</p>;

  const offered = new Set(genres.data?.map((g) => g.id));
  const archived = current.filter((g) => value.includes(g.id) && !offered.has(g.id));
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : value.length < MAX_GENRES ? [...value, id] : value);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Thể loại">
        {!genres.data?.length && (
          <span className="text-xs text-muted-foreground">Chưa có thể loại nào. Nhờ Quản trị viên thêm ở trang Thể loại.</span>
        )}
        {archived.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed
            onClick={() => toggle(g.id)}
            title="Thể loại đã ngừng dùng: phim vẫn giữ, bấm để gỡ (gỡ rồi không chọn lại được)"
            className="px-2.5 py-1 rounded-full text-xs border border-dashed border-border bg-muted text-muted-foreground cursor-pointer"
          >
            {g.name} (ngừng dùng)
          </button>
        ))}
        {genres.data?.map((g) => {
          const on = value.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(g.id)}
              disabled={!on && value.length >= MAX_GENRES}
              className={`px-2.5 py-1 rounded-full text-xs border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                on
                  ? 'bg-primary border-primary/50 text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-primary/50'
              }`}
            >
              {g.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
