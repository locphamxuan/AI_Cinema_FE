'use client';

import type { ReactNode } from 'react';
import { Archive, ArchiveRestore, Film, GitMerge, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import type { Genre } from '@/types/production';

export type GenreAction = 'edit' | 'archive' | 'restore' | 'merge' | 'delete';

/**
 * One genre of the catalog: name, status, description and film count on the left, its actions on the right. The
 * actions show their label from xl up and only their icon below (with the label as tooltip and accessible name), so
 * the list never scrolls sideways.
 */
export function GenreRow({ genre, busy, onAction }: { genre: Genre; busy: boolean; onAction: (action: GenreAction) => void }) {
  const used = genre.movieCount ?? 0;
  const archived = Boolean(genre.archivedAt);

  return (
    <li aria-label={genre.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-muted/40">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn('truncate font-medium', archived && 'text-muted-foreground')}>{genre.name}</span>
          {archived ? <Badge>Ngừng dùng</Badge> : <Badge tone="emerald" dot>Đang dùng</Badge>}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground" title={genre.description ?? undefined}>
          {genre.description || 'Chưa có mô tả'}
        </p>
      </div>

      <span className="inline-flex w-20 shrink-0 items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
        <Film className="size-3.5" aria-hidden="true" />
        {used} phim
      </span>

      <div className="flex shrink-0 items-center gap-1">
        <RowAction label="Sửa" icon={<Pencil />} disabled={busy} onClick={() => onAction('edit')} />
        {archived ? (
          <RowAction label="Khôi phục" icon={<ArchiveRestore />} wide disabled={busy} onClick={() => onAction('restore')} />
        ) : (
          <RowAction label="Ngừng dùng" icon={<Archive />} wide disabled={busy} onClick={() => onAction('archive')} />
        )}
        <RowAction label="Gộp" icon={<GitMerge />} disabled={busy} onClick={() => onAction('merge')} />
        <RowAction
          label="Xoá"
          icon={<Trash2 />}
          danger
          disabled={busy || used > 0}
          hint={used > 0 ? `Đang gắn với ${used} phim: hãy Ngừng dùng hoặc Gộp` : undefined}
          onClick={() => onAction('delete')}
        />
      </div>
    </li>
  );
}

function RowAction({
  label,
  icon,
  hint,
  danger = false,
  wide = false,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  hint?: string;
  danger?: boolean;
  /** The archive / restore toggle keeps one width, so the film-count column stays straight down the list. */
  wide?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={hint ?? label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors [&_svg]:size-4',
        'disabled:cursor-not-allowed disabled:opacity-40',
        wide && 'xl:w-28',
        danger
          ? 'enabled:hover:bg-destructive/10 enabled:hover:text-destructive'
          : 'enabled:hover:bg-muted enabled:hover:text-foreground',
      )}
    >
      {icon}
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
}
