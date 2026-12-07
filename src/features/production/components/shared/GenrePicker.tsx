'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { useCan } from '@/hooks/useCan';
import { PERMISSION } from '@/lib/permissions';
import { productionService } from '@/services/productionService';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import type { Genre } from '@/types/production';

const MAX_GENRES = 5;

/**
 * Toggle chips over the active genre catalog; at most MAX_GENRES (BR-12). `current` is what the film already has: a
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
  const canAdd = useCan()(PERMISSION.GENRE_MANAGE);
  const [newName, setNewName] = useState('');
  const { busy, run } = useAction();

  if (genres.loading && !genres.data) return <p className="text-xs text-muted-foreground">Đang tải thể loại…</p>;

  const offered = new Set(genres.data?.map((g) => g.id));
  const archived = current.filter((g) => value.includes(g.id) && !offered.has(g.id));
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : value.length < MAX_GENRES ? [...value, id] : value);

  const add = async () => {
    const genre = await run(() => productionService.createGenre(newName.trim()));
    if (!genre) return;
    setNewName('');
    await genres.reload();
    if (!value.includes(genre.id) && value.length < MAX_GENRES) onChange([...value, genre.id]);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Thể loại">
        {!genres.data?.length && <span className="text-xs text-muted-foreground">Chưa có thể loại nào.</span>}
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
      {canAdd && (
        <div className="flex items-center gap-2 max-w-sm">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (newName.trim()) void add();
              }
            }}
            placeholder="Thể loại chưa có trong danh sách…"
            aria-label="Tên thể loại mới"
            maxLength={100}
            className={`${fieldInputClass} py-1.5`}
          />
          <Button type="button" size="sm" variant="secondary" disabled={!newName.trim() || busy} onClick={add}>
            Thêm
          </Button>
        </div>
      )}
    </div>
  );
}
