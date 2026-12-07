'use client';

import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/utils';
import { productionService } from '@/services/productionService';
import type { Genre } from '@/types/production';

/**
 * Picks the active genre that takes over `source`: its films and the members who followed it move there, then
 * `source` is deleted (BE POST /genres/:id/merge). The targets are a list inside the dialog, not a dropdown: the
 * dialog blocks the mouse wheel outside itself, so a dropdown menu drawn over the page could not be scrolled.
 */
export function GenreMergeModal({
  source,
  busy,
  onClose,
  onMerge,
}: {
  source: Genre | null;
  busy: boolean;
  onClose: () => void;
  onMerge: (targetId: string) => void;
}) {
  return (
    <Modal open={source !== null} onClose={onClose} title="Gộp thể loại" maxWidth="max-w-lg">
      {source && <MergeForm key={source.id} source={source} busy={busy} onClose={onClose} onMerge={onMerge} />}
    </Modal>
  );
}

/** Keyed by the source genre, so opening the dialog for another genre starts from an empty search. */
function MergeForm({
  source,
  busy,
  onClose,
  onMerge,
}: {
  source: Genre;
  busy: boolean;
  onClose: () => void;
  onMerge: (targetId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<Genre | null>(null);
  const needle = search.trim();
  const targets = useResource(`admin:genres:merge-targets:${source.id}:${needle}`, () =>
    productionService.pageGenres(1, 100, needle, 'active'),
  );
  const options = (targets.data?.data ?? []).filter((genre) => genre.id !== source.id);
  const used = source.movieCount ?? 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (target) onMerge(target.id);
      }}
    >
      <p className="text-sm text-muted-foreground">
        Gộp <strong className="text-foreground">&ldquo;{source.name}&rdquo;</strong> ({used} phim) vào thể loại được
        chọn dưới đây.
      </p>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Tìm thể loại đích"
          aria-label="Tìm thể loại đích"
          className={cn(fieldInputClass, 'pl-9')}
        />
      </div>

      <div
        role="radiogroup"
        aria-label="Thể loại đích"
        className="max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-border"
      >
        {targets.loading && !targets.data && <p className="p-4 text-sm text-muted-foreground">Đang tải thể loại…</p>}
        {targets.data && options.length === 0 && (
          <p className="p-4 text-sm text-muted-foreground">{needle ? 'Không có thể loại nào khớp.' : 'Chưa có thể loại nào khác.'}</p>
        )}
        <ul className="divide-y divide-border">
          {options.map((genre) => {
            const on = target?.id === genre.id;
            return (
              <li key={genre.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setTarget(genre)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors',
                    on ? 'bg-primary/10 text-foreground' : 'hover:bg-muted/60',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex size-4 shrink-0 items-center justify-center rounded-full border',
                      on ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                    )}
                    aria-hidden="true"
                  >
                    {on && <Check className="size-3" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{genre.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{genre.movieCount ?? 0} phim</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {target && (
        <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          {used} phim và sở thích của thành viên chuyển sang <strong className="text-foreground">&ldquo;{target.name}&rdquo;</strong>,
          sau đó &ldquo;{source.name}&rdquo; bị xoá khỏi danh sách. Không hoàn tác được.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Huỷ
        </Button>
        <Button type="submit" disabled={busy || !target}>
          Gộp
        </Button>
      </div>
    </form>
  );
}
