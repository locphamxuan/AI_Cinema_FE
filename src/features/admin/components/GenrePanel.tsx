'use client';

import { useState } from 'react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { MetaPager } from '@/components/data/MetaPager';
import { ErrorNote, Panel } from '@/components/data/ui';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/utils';
import { productionService } from '@/services/productionService';
import type { Genre, GenreStatus } from '@/types/production';
import { GenreEditModal } from './GenreEditModal';
import { GenreMergeModal } from './GenreMergeModal';
import { GenreRow, type GenreAction } from './GenreRow';

const PAGE_SIZE = 20;
const STATUS_TABS: { value: GenreStatus; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang dùng' },
  { value: 'archived', label: 'Ngừng dùng' },
];

type Pending = { kind: 'archive' | 'delete'; genre: Genre } | null;

/**
 * The genre catalog. A genre films already carry is never taken off them: the Admin archives it (the pickers stop
 * offering it, films keep it) or merges it into another genre; only a genre no film carries can be deleted.
 */
export function GenrePanel() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<GenreStatus>('all');
  const [name, setName] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<Pending>(null);
  const [merging, setMerging] = useState<Genre | null>(null);
  const [editing, setEditing] = useState<Genre | null>(null);
  const needle = search.trim();
  const genres = useResource(`admin:genres:${status}:${page}:${needle}`, () =>
    productionService.pageGenres(page, PAGE_SIZE, needle, status),
  );
  const { busy, run } = useAction({ onStale: () => genres.reload() });
  const shown = genres.data?.data ?? [];

  const act = async (call: () => Promise<unknown>) => {
    const done = await call();
    if (done) await genres.reload();
  };
  const add = () =>
    act(async () => {
      const created = await run(() => productionService.createGenre(name.trim()), 'Đã thêm thể loại');
      if (created) setName('');
      return created;
    });
  const confirm = () => {
    if (!pending) return;
    const { kind, genre } = pending;
    setPending(null);
    void act(() =>
      kind === 'archive'
        ? run(() => productionService.archiveGenre(genre.id), `Đã ngừng dùng "${genre.name}"`)
        : run(() => productionService.deleteGenre(genre.id), `Đã xoá "${genre.name}"`),
    );
  };
  const restore = (genre: Genre) =>
    act(() => run(() => productionService.restoreGenre(genre.id), `Đã khôi phục "${genre.name}"`));
  const save = (input: { name: string; description: string }) => {
    const genre = editing;
    if (!genre) return;
    void act(async () => {
      const saved = await run(() => productionService.updateGenre(genre.id, input), 'Đã lưu thể loại');
      if (saved) setEditing(null);
      return saved;
    });
  };
  const onAction = (genre: Genre) => (action: GenreAction) => {
    if (action === 'edit') setEditing(genre);
    else if (action === 'merge') setMerging(genre);
    else if (action === 'restore') void restore(genre);
    else setPending({ kind: action, genre });
  };
  const merge = (targetId: string) => {
    const source = merging;
    setMerging(null);
    if (source) void act(() => run(() => productionService.mergeGenre(source.id, targetId), `Đã gộp "${source.name}"`));
  };

  return (
    <Panel title="Thể loại phim">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Tìm thể loại theo tên"
            aria-label="Tìm thể loại"
            className={cn(fieldInputClass, 'pl-9')}
          />
        </div>
        <div role="group" aria-label="Trạng thái thể loại" className="inline-flex shrink-0 rounded-xl border border-border bg-muted/50 p-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={status === tab.value}
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                status === tab.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <form
          className="flex min-w-64 flex-1 items-center gap-2 lg:max-w-sm"
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Tên thể loại mới"
            aria-label="Tên thể loại mới"
            maxLength={100}
            className={fieldInputClass}
          />
          <Button type="submit" size="sm" className="shrink-0" disabled={busy || !name.trim()}>
            <Plus className="size-4" aria-hidden="true" />
            Thêm
          </Button>
        </form>
      </div>

      {genres.error && <ErrorNote message={genres.error} onRetry={genres.reload} />}
      {genres.loading && !genres.data && <p className="text-sm text-muted-foreground">Đang tải thể loại…</p>}
      {genres.data && shown.length === 0 && (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {needle ? 'Không có thể loại nào khớp.' : 'Chưa có thể loại nào.'}
        </p>
      )}
      {shown.length > 0 && (
        <ul aria-label="Danh sách thể loại" className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {shown.map((genre) => (
            <GenreRow key={genre.id} genre={genre} busy={busy} onAction={onAction(genre)} />
          ))}
        </ul>
      )}
      {genres.data && <MetaPager meta={genres.data.meta} onPage={setPage} />}

      <ConfirmModal
        open={pending !== null}
        tone={pending?.kind === 'delete' ? 'danger' : 'warning'}
        title={pending?.kind === 'delete' ? 'Xoá thể loại' : 'Ngừng dùng thể loại'}
        description={pending ? `"${pending.genre.name}" đang gắn với ${pending.genre.movieCount ?? 0} phim.` : ''}
        consequence={
          pending?.kind === 'delete'
            ? 'thể loại bị xoá hẳn khỏi danh sách.'
            : 'các phim đã có thể loại này vẫn giữ nguyên; thể loại không còn hiện khi lập dự án, sửa phim hay chọn sở thích trên ứng dụng. Có thể khôi phục lại.'
        }
        confirmLabel={pending?.kind === 'delete' ? 'Xoá' : 'Ngừng dùng'}
        busy={busy}
        onClose={() => setPending(null)}
        onConfirm={confirm}
      />
      <GenreEditModal genre={editing} busy={busy} onClose={() => setEditing(null)} onSave={save} />
      <GenreMergeModal source={merging} busy={busy} onClose={() => setMerging(null)} onMerge={merge} />
    </Panel>
  );
}
