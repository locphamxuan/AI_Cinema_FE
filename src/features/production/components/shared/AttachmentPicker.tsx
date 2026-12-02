'use client';

import { useRef } from 'react';
import { Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatBytes } from '@/lib/format';
import { ATTACHMENT_ACCEPT, ATTACHMENT_HINT, ATTACHMENT_MAX_BYTES } from '../../lib/attachments';

/**
 * Files picked beside a text field of the new project (owner, 2026-12-01): kept in the form and uploaded once the
 * project exists. A file over the backend limit is never added.
 */
export function AttachmentPicker({
  label,
  files,
  onChange,
}: {
  label: string;
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()}>
          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </Button>
        <span className="text-[11px] text-muted-foreground">{ATTACHMENT_HINT}</span>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ATTACHMENT_ACCEPT}
        aria-label={label}
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []).filter((file) => file.size <= ATTACHMENT_MAX_BYTES);
          onChange([...files, ...picked]);
          e.target.value = '';
        }}
      />
      {files.length > 0 && (
        <ul className="space-y-1 text-xs">
          {files.map((file, i) => (
            <li key={`${file.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg bg-muted px-2.5 py-1.5">
              <span className="truncate">
                {file.name} <span className="text-muted-foreground">({formatBytes(file.size)})</span>
              </span>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                aria-label={`Bỏ ${file.name}`}
                className="text-muted-foreground hover:text-destructive cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
