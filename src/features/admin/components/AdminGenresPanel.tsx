'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { productionService } from '@/services/productionService';
import type { Genre } from '@/types/production';

/**
 * Every genre in the catalog, each with a delete button. A deleted genre leaves every film that had it, released ones
 * included, so the Mobile app stops showing it; members are not notified (BE DELETE /genres/:id, 03/12/2026).
 */
export function AdminGenresPanel({ movieCount, onDeleted }: { movieCount: Map<string, number>; onDeleted: () => unknown }) {
  const genres = useResource('admin:genres:all', productionService.listGenres);
  const [pending, setPending] = useState<Genre | null>(null);
  const { busy, run } = useAction();

  const confirm = async () => {
    if (!pending) return;
    const done = await run(() => productionService.deleteGenre(pending.id), `Đã xoá thể loại "${pending.name}"`);
    setPending(null);
    if (done) await Promise.all([genres.reload(), onDeleted()]);
  };

  const list = genres.data ?? [];
  const used = pending ? (movieCount.get(pending.id) ?? 0) : 0;
  return (
    <Panel title={`Thể loại phim (${list.length})`} description="Xoá thể loại không còn dùng. Phim đang có thể loại đó sẽ bỏ nó đi.">
      {genres.error && <ErrorNote message={genres.error} onRetry={genres.reload} />}
      {genres.loading && !genres.data && <Loading />}
      {genres.data && list.length === 0 && <Empty>Chưa có thể loại nào.</Empty>}
      {list.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Danh sách thể loại">
          {list.map((genre) => (
            <li key={genre.id} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 py-1 pl-3 pr-1 text-xs">
              <span className="text-foreground">{genre.name}</span>
              <span className="text-muted-foreground tabular-nums">({movieCount.get(genre.id) ?? 0})</span>
              <button
                type="button"
                onClick={() => setPending(genre)}
                aria-label={`Xoá thể loại ${genre.name}`}
                className="ml-0.5 inline-flex size-5 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmModal
        open={pending !== null}
        tone="danger"
        title="Xoá thể loại"
        description={pending ? `"${pending.name}" đang gắn với ${used} phim trên nền tảng.` : ''}
        consequence="thể loại bị xoá hẳn và biến mất khỏi mọi phim, kể cả phim đã phát hành trên ứng dụng. Thành viên không nhận thông báo."
        confirmLabel="Xoá"
        busy={busy}
        onClose={() => setPending(null)}
        onConfirm={() => void confirm()}
      />
    </Panel>
  );
}
