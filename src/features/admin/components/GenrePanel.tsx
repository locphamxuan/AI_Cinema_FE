'use client';

import { useState } from 'react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { MetaPager } from '@/components/data/MetaPager';
import { ErrorNote, Panel } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { productionService } from '@/services/productionService';
import type { Genre, GenreStatus } from '@/types/production';
import { GenreEditModal } from './GenreEditModal';
import { GenreMergeModal } from './GenreMergeModal';

const PAGE_SIZE = 20;
const STATUS_OPTIONS: { value: GenreStatus; label: string }[] = [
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
  const merge = (targetId: string) => {
    const source = merging;
    setMerging(null);
    if (source) void act(() => run(() => productionService.mergeGenre(source.id, targetId), `Đã gộp "${source.name}"`));
  };

  return (
    <Panel
      title="Thể loại phim"
      description="Danh sách thể loại dùng chung, tối đa 5 thể loại cho mỗi phim. Sửa tên thì phim tự hiện tên mới. Thể loại đã gắn với phim không bị gỡ khỏi phim: hãy Ngừng dùng (phim giữ nguyên, không chọn mới được nữa) hoặc Gộp vào thể loại khác. Chỉ xoá được thể loại chưa có phim nào."
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_10rem_1fr]">
        <input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Tìm thể loại theo tên"
          aria-label="Tìm thể loại"
          className={fieldInputClass}
        />
        <Select
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
          aria-label="Trạng thái thể loại"
        />
        <form
          className="flex items-center gap-2"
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
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>
            Thêm
          </Button>
        </form>
      </div>

      {genres.error && <ErrorNote message={genres.error} onRetry={genres.reload} />}
      {genres.loading && !genres.data && <p className="text-sm text-muted-foreground">Đang tải thể loại…</p>}
      {genres.data && shown.length === 0 && (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {needle ? 'Không có thể loại nào khớp.' : 'Chưa có thể loại nào.'}
        </p>
      )}
      {shown.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên thể loại</TableHead>
              <TableHead>Mô tả</TableHead>
              <TableHead className="text-right">Số phim</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((genre) => {
              const used = genre.movieCount ?? 0;
              return (
                <TableRow key={genre.id}>
                  <TableCell className="font-medium">{genre.name}</TableCell>
                  <TableCell className="text-muted-foreground">{genre.description ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{used}</TableCell>
                  <TableCell>
                    {genre.archivedAt ? <Badge>Ngừng dùng</Badge> : <Badge tone="emerald">Đang dùng</Badge>}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setEditing(genre)}>
                        Sửa
                      </Button>
                      {genre.archivedAt ? (
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void restore(genre)}>
                          Khôi phục
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => setPending({ kind: 'archive', genre })}>
                          Ngừng dùng
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setMerging(genre)}>
                        Gộp
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy || used > 0}
                        title={used > 0 ? `Đang gắn với ${used} phim; hãy Ngừng dùng hoặc Gộp` : undefined}
                        onClick={() => setPending({ kind: 'delete', genre })}
                      >
                        Xoá
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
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
