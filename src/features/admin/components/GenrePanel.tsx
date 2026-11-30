'use client';

import { useState } from 'react';
import { ErrorNote, Panel } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { productionService } from '@/services/productionService';

/** The genre catalog: the list every project picks from, and a form to add a genre it does not have yet. */
export function GenrePanel() {
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const genres = useResource('admin:genres', productionService.listGenres);
  const { busy, run } = useAction({ onStale: () => genres.reload() });

  const needle = search.trim().toLowerCase();
  const shown = (genres.data ?? []).filter((genre) => genre.name.toLowerCase().includes(needle));

  const add = async () => {
    const created = await run(() => productionService.createGenre(name.trim()), 'Đã thêm thể loại');
    if (!created) return;
    setName('');
    await genres.reload();
  };

  return (
    <Panel
      title="Thể loại phim"
      description="Danh sách thể loại dùng chung. Content Manager chọn thể loại khi lập dự án, tối đa 5 thể loại cho mỗi phim. Tên trùng một thể loại đã có (không phân biệt hoa thường) sẽ dùng lại thể loại đó."
    >
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Tìm thể loại theo tên"
          aria-label="Tìm thể loại"
          className={fieldInputClass}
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
          {genres.data.length === 0 ? 'Chưa có thể loại nào.' : 'Không có thể loại nào khớp.'}
        </p>
      )}
      {shown.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên thể loại</TableHead>
              <TableHead>Mô tả</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((genre) => (
              <TableRow key={genre.id}>
                <TableCell className="font-medium">{genre.name}</TableCell>
                <TableCell className="text-muted-foreground">{genre.description ?? '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
