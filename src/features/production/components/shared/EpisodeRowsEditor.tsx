'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { getTodayDateString } from '@/lib/dateUtils';
import type { NewEpisodeInput } from '@/types/production';
import { addDays } from '@/lib/format';

export interface EpisodeDraft {
  title: string;
  /** Minutes; the API takes seconds. No platform limit (BR-31), only the API's 12 h. */
  minutes: number;
  /** YYYY-MM-DD: the day the studio must deliver the episode. */
  deadline: string;
}

export const MAX_EPISODE_MINUTES = 12 * 60;
/** NewSeasonDto.episodes: a season holds 1 to 100 episodes (BR-37). */
export const MAX_EPISODES_PER_SEASON = 100;

export function emptyEpisode(n: number, deadline = ''): EpisodeDraft {
  return { title: `Tập ${n}`, minutes: 20, deadline };
}

export function toEpisodeInput(e: EpisodeDraft): NewEpisodeInput {
  return {
    title: e.title.trim(),
    targetDurationSeconds: Math.round(e.minutes * 60),
    deliveryDeadline: e.deadline,
  };
}

/** Why a deadline is refused, or null: required, not in the past, and strictly before the release day (03/12/2026). */
export function deadlineError(deadline: string, releaseDate?: string | null): string | null {
  if (!deadline) return 'Chọn hạn giao.';
  if (deadline < getTodayDateString()) return 'Hạn giao không được trước hôm nay.';
  if (releaseDate && deadline >= releaseDate) return 'Hạn giao phải trước ngày phát hành.';
  return null;
}

/** A deadline is required, cannot be in the past and falls before the release day (YYYY-MM-DD compares as text). */
export const deadlineValid = (deadline: string, releaseDate?: string | null) => deadlineError(deadline, releaseDate) === null;

/** The last day a deadline may take: the day before the release day. */
export const lastDeadline = (releaseDate?: string | null) => (releaseDate ? addDays(releaseDate, -1) : undefined);

export function episodesValid(list: EpisodeDraft[], releaseDate?: string | null): boolean {
  return (
    list.length > 0 &&
    list.every(
      (e) => e.title.trim() && e.minutes > 0 && e.minutes <= MAX_EPISODE_MINUTES && deadlineValid(e.deadline, releaseDate),
    )
  );
}

/** One grid for the header and every row, so the columns line up. */
const ROW = 'grid grid-cols-[2rem_minmax(0,1fr)_6.5rem_10rem_2rem] items-center gap-2';

/** Rows of episode title, target length and delivery deadline, as the Content Manager plans a season. Numbers count within the season. */
export function EpisodeRowsEditor({
  episodes,
  onChange,
  firstNumber = 1,
  releaseDate,
}: {
  episodes: EpisodeDraft[];
  onChange: (episodes: EpisodeDraft[]) => void;
  /** The first episode's number within its season. */
  firstNumber?: number;
  /** YYYY-MM-DD: every deadline falls before it. */
  releaseDate?: string;
}) {
  const update = (i: number, patch: Partial<EpisodeDraft>) => onChange(episodes.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const today = getTodayDateString();
  const max = lastDeadline(releaseDate);
  const addEpisode = () => {
    const last = episodes[episodes.length - 1]?.deadline;
    let next = last ? addDays(last, 7) : '';
    if (next && max && next > max) next = max;
    onChange([...episodes, emptyEpisode(firstNumber + episodes.length, next)]);
  };

  return (
    <div className="space-y-2">
      <div aria-hidden="true" className={`${ROW} text-xs font-medium text-muted-foreground`}>
        <span className="text-right">#</span>
        <span>Tên tập</span>
        <span>Thời lượng</span>
        <span>Hạn Hãng phim giao</span>
        <span />
      </div>
      {episodes.map((ep, i) => {
        const n = firstNumber + i;
        const error = ep.deadline ? deadlineError(ep.deadline, releaseDate) : null;
        return (
          <div key={i} className="space-y-1">
            <div className={ROW}>
              <span className="text-xs text-muted-foreground text-right tabular-nums">{n}</span>
              <input
                value={ep.title}
                onChange={(e) => update(i, { title: e.target.value })}
                aria-label={`Tên tập ${n}`}
                maxLength={255}
                className={`${fieldInputClass} py-1.5`}
              />
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  max={MAX_EPISODE_MINUTES}
                  value={ep.minutes}
                  onChange={(e) => update(i, { minutes: Number(e.target.value) })}
                  aria-label={`Thời lượng mục tiêu tập ${n} (phút)`}
                  className={`${fieldInputClass} py-1.5 pr-10 tabular-nums`}
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">phút</span>
              </div>
              <input
                type="date"
                min={today}
                max={max}
                value={ep.deadline}
                onChange={(e) => update(i, { deadline: e.target.value })}
                aria-label={`Hạn giao tập ${n}`}
                aria-invalid={!!error}
                title="Hạn Hãng phim phải giao tập này"
                className={`${fieldInputClass} py-1.5 ${error ? 'border-destructive/60' : ''}`}
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={episodes.length <= 1}
                onClick={() => onChange(episodes.filter((_, j) => j !== i))}
                aria-label={`Bỏ tập ${n}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
            {error && (
              <p role="alert" className="text-[11px] text-destructive text-right pr-10">
                Tập {n}: {error}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button type="button" size="sm" variant="secondary" onClick={addEpisode} disabled={episodes.length >= MAX_EPISODES_PER_SEASON}>
          <Plus className="w-3.5 h-3.5" /> Thêm tập
        </Button>
        <p className="text-[11px] text-muted-foreground">
          {episodes.length >= MAX_EPISODES_PER_SEASON
            ? `Một mùa có tối đa ${MAX_EPISODES_PER_SEASON} tập.`
            : releaseDate
              ? 'Hạn giao bắt buộc, từ hôm nay đến trước ngày phát hành.'
              : 'Hạn giao bắt buộc, không trước hôm nay.'}
        </p>
      </div>
    </div>
  );
}
