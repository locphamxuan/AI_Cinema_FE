'use client';

import { useEffect, useState } from 'react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { ErrorNote, Panel } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { Input } from '@/components/ui/input';
import { useResource } from '@/hooks/useResource';
import { useAction } from '@/hooks/useAction';
import { productionService } from '@/services/productionService';
import type { Genre } from '@/types/production';

const PAGE_SIZE = 20;

export function GenrePanel() {
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const list = useResource(
    `genres:${text}:${page}`,
    () => productionService.listGenres(),
  );
  const { busy, run } = useAction({ onStale: () => list.reload() });

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
    }, 100);
    return () => clearTimeout(timer);
  }, [text]);

  const items: Genre[] = list.data ?? [];
  const filtered = items.filter((g) => g.name.toLowerCase().includes(text.toLowerCase().trim()));

  const createGenre = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const done = await run(() => productionService.createGenre(trimmed), 'ÄÃ£ thÃªm thá»¿ lÃ³i');
    setCreating(false);
    setName('');
    if (done) await list.reload();
  };

  return (
    <Panel
      title="Thá»¿ lÃ³c"
      description="NiÃªm tÃ©m thá»¿ lÃ³c dÃÃ¹ng dÃ¹ng dÃ¹ng cho cáº¡c dá»± Ã¡nh phÃ­m. Content Manager chá»n thá»¿ lÃ³c khi khái táº¡o dá»± Ã¡nh phÃ­m; Reviewer chá»n thá»¿ lÃ³c hiá»n thá»­ trÃªn trÃ nh phÃ­m."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          ThÃªm thá»¿ lÃ³c
        </Button>
      }
    >
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="TÃ¬m thá»¿ lÃ³c theo tÃªn"
          aria-label="TÃ¬m thá»¿ lÃ³c"
          className={fieldInputClass}
        />
        {creating ? (
          <div className="flex items-center gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="TÃªn thá»¿ lÃ³c mÃ i"
              aria-label="TÃªn thá»¿ lÃ³c mÃ i"
              className={fieldInputClass}
            />
            <Button size="sm" onClick={createGenre} disabled={busy || !name.trim()}>
              LÆ°u
            </Button>
          </div>
        ) : null}
      </div>

      {list.loading && !list.data ? (
        <div className="p-8 text-center text-xs text-muted-foreground">
          <div className="w-6 h-6 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p>Äang táº£i thá»¿ lÃ³c...</p>
        </div>
      ) : list.error ? (
        <ErrorNote message={list.error} />
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
          KhÃ´ng cÃ³ thá»¿ lÃ³c nÃ o khÃ´p.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-1/3">TÃªn thá»¿ lÃ³c</TableHead>
              <TableHead className="w-1/3">MÃ£</TableHead>
              <TableHead className="w-1/3 text-right">NgÃ y táº¡o</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((g) => (
              <TableRow key={g.id}>
                <TableCell className="font-medium">{g.name}</TableCell>
                <TableCell>{g.id.slice(0, 8)}</TableCell>
                <TableCell className="text-right text-xs text-muted-foreground">{g.createdAt.slice(0, 10)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {creating && (
        <ConfirmModal
          open={creating}
          onOpenChange={setCreating}
          title="ThÃªm thá»¿ lÃ³c mÃ i"
          description={`TÃªn: ${name}`}
          confirm={createGenre}
          confirmLabel="LÆ°u thá»¿ lÃ³c"
          cancel={() => {
            setCreating(false);
            setName('');
          }}
        />
      )}
    </Panel>
  );
}
