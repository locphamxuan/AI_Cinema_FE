'use client';

import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { toast } from '@/components/ui/Toast';
import { getTodayDateString } from '@/lib/dateUtils';
import { formatBytes } from '@/lib/format';
import type { IdeaFile } from '@/types/production';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from '../../lib/attachments';
import {
  MAX_EPISODE_MINUTES,
  deadlineValid,
  releaseDateValid,
  type ReleaseWindowDraft,
} from '../shared/EpisodeRowsEditor';

export interface EpisodeValues {
  title: string;
  minutes: number;
  deadline: string;
  releaseDate: string;
  script: string;
}

export function EpisodeForm(props: {
  values: EpisodeValues;
  window: ReleaseWindowDraft;
  handedOff?: boolean;
  deadlineRequired?: boolean;
  scriptFile: File | null;
  scriptFiles?: IdeaFile[];
  onScriptFileChange: (file: File | null) => void;
  onDownloadScriptFile?: (file: IdeaFile) => void;
  onChange: (values: EpisodeValues) => void;
  busy: boolean;
  submitLabel: string;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  const { values, window } = props;
  const set = (patch: Partial<EpisodeValues>) => props.onChange({ ...values, ...patch });
  const deadlineOk = props.deadlineRequired === false || deadlineValid(values.deadline);
  const releaseOk = releaseDateValid(values.releaseDate, values.deadline, window);
  const valid = values.title.trim() && values.minutes > 0 && values.minutes <= MAX_EPISODE_MINUTES && deadlineOk && releaseOk;

  return (
    <form onSubmit={props.onSubmit} className="space-y-4">
      <FormField label="Tên tập" required>
        <input value={values.title} onChange={(e) => set({ title: e.target.value })} maxLength={255} required className={fieldInputClass} />
      </FormField>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField
          label="Thời lượng mục tiêu (phút)"
          error={values.minutes > 0 && values.minutes <= MAX_EPISODE_MINUTES ? null : `Từ 1 đến ${MAX_EPISODE_MINUTES} phút.`}
        >
          <input type="number" min={1} max={MAX_EPISODE_MINUTES} value={values.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })} className={fieldInputClass} />
        </FormField>
        <FormField label="Hạn Hãng phim giao trước" error={values.deadline && !deadlineOk ? 'Hạn giao không được trước hôm nay.' : null}>
          <input type="date" min={getTodayDateString()} value={values.deadline} onChange={(e) => set({ deadline: e.target.value })} required={props.deadlineRequired !== false} className={fieldInputClass} />
        </FormField>
        <FormField label="Phát hành vào ngày" error={releaseOk ? null : 'Phải nằm trong khoảng phát hành của mùa và không trước hạn giao.'}>
          <input type="date" min={values.deadline || undefined} value={values.releaseDate} onChange={(e) => set({ releaseDate: e.target.value })} className={`${fieldInputClass} ${releaseOk ? '' : 'border-destructive/50'}`} />
        </FormField>
      </div>
      {(window.start || window.end) && (
        <p className="text-[11px] text-muted-foreground">
          Khoảng phát hành của mùa: {window.start || '…'} → {window.end || '…'}.
        </p>
      )}
      {props.handedOff && <p className="text-[11px] text-muted-foreground">Đã giao cho Hãng phim: Hãng phim cũng phải nộp theo hạn mới.</p>}
      <FormField label="Kịch bản của tập">
        <textarea
          rows={7}
          value={values.script}
          onChange={(e) => set({ script: e.target.value })}
          maxLength={200_000}
          placeholder="Viết kịch bản để hãng phim sản xuất tập này."
          className={fieldTextareaClass}
        />
      </FormField>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="relative inline-flex">
            <Button type="button" size="sm" variant="secondary" disabled={props.busy} aria-hidden="true" tabIndex={-1}>
              Đính kèm kịch bản
            </Button>
            <input
              type="file"
              accept={ATTACHMENT_ACCEPT}
              aria-label="Đính kèm kịch bản"
              disabled={props.busy}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                if (file && file.size > ATTACHMENT_MAX_BYTES) {
                  toast.error('Tệp quá lớn', `${file.name} nặng ${formatBytes(file.size)}; mỗi tệp tối đa 100 MB.`);
                  e.target.value = '';
                  return;
                }
                props.onScriptFileChange(file);
              }}
            />
          </span>
          {props.scriptFile && (
            <span className="text-xs text-muted-foreground">
              {props.scriptFile.name} · {formatBytes(props.scriptFile.size)}
              <button type="button" className="ml-2 underline" onClick={() => props.onScriptFileChange(null)}>
                Bỏ tệp
              </button>
            </span>
          )}
        </div>
        {props.scriptFiles?.length ? (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {props.scriptFiles.map((file) => (
              <li key={file.id}>
                <button type="button" className="underline" onClick={() => props.onDownloadScriptFile?.(file)}>
                  Tải {file.fileName}
                </button>
                <span> · v{file.version} · {formatBytes(file.sizeBytes)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={props.onCancel}>
          Huỷ
        </Button>
        <Button type="submit" disabled={props.busy || !valid}>
          {props.submitLabel}
        </Button>
      </div>
    </form>
  );
}
