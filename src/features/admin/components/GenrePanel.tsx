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
    const done = await run(() => productionService.createGenre(trimmed), 'Ã„ÂÃƒÂ£ thÃƒÂªm thÃ¡Â»Â¿ lÃƒÂ³i');
    setCreating(false);
    setName('');
    if (done) await list.reload();
  };

  return (
    <Panel
      title="ThÃ¡Â»Â¿ lÃƒÂ³c"
      description="NiÃƒÂªm tÃƒÂ©m thÃ¡Â»Â¿ lÃƒÂ³c dÃƒÃƒÂ¹ng dÃƒÂ¹ng dÃƒÂ¹ng cho cÃ¡ÂºÂ¡c dÃ¡Â»Â± ÃƒÂ¡nh phÃƒÂ­m. Content Manager chÃ¡Â»Ân thÃ¡Â»Â¿ lÃƒÂ³c khi khÃ¡i tÃ¡ÂºÂ¡o dÃ¡Â»Â± ÃƒÂ¡nh phÃƒÂ­m; Reviewer chÃ¡Â»Ân thÃ¡Â»Â¿ lÃƒÂ³c hiÃ¡Â»Â‡n thÃ¡Â»Â­ trÃƒÂªn trÃƒ nh phÃƒÂ­m."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          ThÃƒÂªm thÃ¡Â»Â¿ lÃƒÂ³c
        </Button>
      }
    >
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="TÃƒÂ¬m thÃ¡Â»Â¿ lÃƒÂ³c theo tÃƒÂªn"
          aria-label="TÃƒÂ¬m thÃ¡Â»Â¿ lÃƒÂ³c"
          className={fieldInputClass}
        />
        {creating ? (
          <div className="flex items-center gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="TÃƒÂªn thÃ¡Â»Â¿ lÃƒÂ³c mÃƒ i"
              aria-label="TÃƒÂªn thÃ¡Â»Â¿ lÃƒÂ³c mÃƒ i"
              className={fieldInputClass}
            />
            <Button size="sm" onClick={createGenre} disabled={busy || !name.trim()}>
              LÃ†Â°u
            </Button>
          </div>
        ) : null}
      </div>

      {list.loading && !list.data ? (
        <div className="p-8 text-center text-xs text-muted-foreground">
          <div className="w-6 h-6 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p>Ã„Âang tÃ¡ÂºÂ£i thÃ¡Â»Â¿ lÃƒÂ³c...</p>
        </div>
      ) : list.error ? (
        <ErrorNote message={list.error} />
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
          KhÃƒÂ´ng cÃƒÂ³ thÃ¡Â»Â¿ lÃƒÂ³c nÃƒ o khÃƒÂ´p.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-1/3">TÃƒÂªn thÃ¡Â»Â¿ lÃƒÂ³c</TableHead>
              <TableHead className="w-1/3">MÃƒÂ£</TableHead>
              <TableHead className="w-1/3 text-right">NgÃƒ y tÃ¡ÂºÂ¡o</TableHead>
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
          title="ThÃƒÂªm thÃ¡Â»Â¿ lÃƒÂ³c mÃƒ i"
          description={`TÃƒÂªn: ${name}`}
          confirm={createGenre}
          confirmLabel="LÃ†Â°u thÃ¡Â»Â¿ lÃƒÂ³c"
          cancel={() => {
            setCreating(false);
            setName('');
          }}
        />
      )}
    </Panel>
  );
}
