'use client';

import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { toast } from '@/components/ui/Toast';
import { getTodayDateString } from '@/lib/dateUtils';
import { formatBytes } from '@/lib/format';
import type { IdeaFile } from '@/types/production';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from '../../lib/attachments';
import { formatDay } from '@/lib/format';
import { MAX_EPISODE_MINUTES, deadlineError, lastDeadline } from '../shared/EpisodeRowsEditor';

export interface EpisodeValues {
  title: string;
  minutes: number;
  deadline: string;
  script: string;
}

export function EpisodeForm(props: {
  values: EpisodeValues;
  /** What the form edits, lower case: "tập", or "phim" for the single part of a feature film (structureWording). */
  item?: string;
  handedOff?: boolean;
  deadlineRequired?: boolean;
  /** YYYY-MM-DD release day of the season: the deadline falls before it. */
  releaseDate?: string;
  /**
   * Set when the episode brings its season with it (the first episode of a feature film or series): the release day
   * is then entered here, as "Thêm mùa" does for a film of several seasons (owner, 04/12/2026).
   */
  onReleaseDateChange?: (releaseDate: string) => void;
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
  const { values } = props;
  const item = props.item ?? 'tập';
  const set = (patch: Partial<EpisodeValues>) => props.onChange({ ...values, ...patch });
  const deadlineProblem = props.deadlineRequired === false ? null : deadlineError(values.deadline, props.releaseDate);
  const deadlineOk = deadlineProblem === null;
  const valid = values.title.trim() && values.minutes > 0 && values.minutes <= MAX_EPISODE_MINUTES && deadlineOk;

  return (
    <form onSubmit={props.onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8rem_11rem] items-start gap-3">
        <FormField label={`Tên ${item}`} required>
          <input value={values.title} onChange={(e) => set({ title: e.target.value })} maxLength={255} required className={fieldInputClass} />
        </FormField>
        <FormField
          label="Thời lượng (phút)"
          error={values.minutes > 0 && values.minutes <= MAX_EPISODE_MINUTES ? null : `Từ 1 đến ${MAX_EPISODE_MINUTES} phút.`}
        >
          <input type="number" min={1} max={MAX_EPISODE_MINUTES} value={values.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })} className={fieldInputClass} />
        </FormField>
        <FormField
          label="Hạn Hãng phim giao"
          required={props.deadlineRequired !== false}
          error={values.deadline ? deadlineProblem : null}
          hint={props.releaseDate ? `Trước ngày phát hành ${formatDay(props.releaseDate)}` : undefined}
        >
          <input
            type="date"
            min={props.deadlineRequired === false ? undefined : getTodayDateString()}
            max={props.deadlineRequired === false ? undefined : lastDeadline(props.releaseDate)}
            value={values.deadline}
            onChange={(e) => set({ deadline: e.target.value })}
            required={props.deadlineRequired !== false}
            className={fieldInputClass}
          />
        </FormField>
      </div>
      {props.onReleaseDateChange && (
        <FormField label="Phát hành vào ngày" hint="Không bắt buộc; hạn giao phải trước ngày này.">
          <input
            type="date"
            min={values.deadline || getTodayDateString()}
            value={props.releaseDate ?? ''}
            onChange={(e) => props.onReleaseDateChange?.(e.target.value)}
            aria-label="Phát hành vào ngày"
            className={`${fieldInputClass} sm:w-52`}
          />
        </FormField>
      )}
      {props.handedOff && <p className="text-[11px] text-muted-foreground">Đã giao cho Hãng phim: Hãng phim cũng phải nộp theo hạn mới.</p>}
      <FormField label={`Kịch bản của ${item}`}>
        <textarea
          rows={6}
          value={values.script}
          onChange={(e) => set({ script: e.target.value })}
          maxLength={200_000}
          placeholder={`Viết kịch bản để Hãng phim sản xuất ${item} này.`}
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
      <div className="flex justify-end gap-2 border-t border-border pt-4">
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
