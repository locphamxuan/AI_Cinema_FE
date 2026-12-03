'use client';

import { Trash2 } from 'lucide-react';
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

/** A deadline is required and cannot be in the past (YYYY-MM-DD compares as text). */
export const deadlineValid = (deadline: string) => !!deadline && deadline >= getTodayDateString();

export function episodesValid(list: EpisodeDraft[]): boolean {
  return (
    list.length > 0 &&
    list.every(
      (e) =>
        e.title.trim() &&
        e.minutes > 0 &&
        e.minutes <= MAX_EPISODE_MINUTES &&
        deadlineValid(e.deadline),
    )
  );
}

/** Rows of episode title, target length and delivery deadline, as the Content Manager plans a season. Numbers count within the season. */
export function EpisodeRowsEditor({
  episodes,
  onChange,
  firstNumber = 1,
}: {
  episodes: EpisodeDraft[];
  onChange: (episodes: EpisodeDraft[]) => void;
  /** The first episode's number within its season. */
  firstNumber?: number;
}) {
  const update = (i: number, patch: Partial<EpisodeDraft>) => onChange(episodes.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const today = getTodayDateString();
  const addEpisode = () => {
    const last = episodes[episodes.length - 1]?.deadline;
    onChange([...episodes, emptyEpisode(firstNumber + episodes.length, last ? addDays(last, 7) : '')]);
  };

  return (
    <div className="space-y-2">
      <div aria-hidden="true" className="hidden sm:flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="w-8 shrink-0 text-right">#</span>
        <span style={{ flex: '1 1 10rem', minWidth: '7rem' }}>Tên tập</span>
        <span style={{ flex: '0 0 6.5rem' }}>Thời lượng</span>
        <span style={{ flex: '0 0 9.5rem' }}>Hạn Hãng phim phải giao</span>
        <span className="w-8 shrink-0" />
      </div>
      {episodes.map((ep, i) => (
        <div key={i} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <span className="w-8 shrink-0 text-[11px] text-muted-foreground text-right">#{firstNumber + i}</span>
          <input
            value={ep.title}
            onChange={(e) => update(i, { title: e.target.value })}
            aria-label={`Tên tập ${firstNumber + i}`}
            maxLength={255}
            className={`${fieldInputClass} py-1.5 min-w-0 flex-1`}
            style={{ width: 'auto', flex: '1 1 10rem', minWidth: '7rem' }}
          />
          <input
            type="number"
            min={1}
            max={MAX_EPISODE_MINUTES}
            value={ep.minutes}
            onChange={(e) => update(i, { minutes: Number(e.target.value) })}
            aria-label={`Thời lượng mục tiêu tập ${firstNumber + i} (phút)`}
            className={`${fieldInputClass} py-1.5 w-20 text-center`}
            style={{ width: '4.5rem', flex: '0 0 4.5rem' }}
          />
          <span className="text-[11px] text-muted-foreground shrink-0">phút</span>
          <input
            type="date"
            min={today}
            value={ep.deadline}
            onChange={(e) => update(i, { deadline: e.target.value })}
            aria-label={`Hạn giao tập ${firstNumber + i}`}
            title="Hạn Hãng phim phải giao tập này"
            className={`${fieldInputClass} py-1.5 ${ep.deadline && !deadlineValid(ep.deadline) ? 'border-destructive/50' : ''}`}
            style={{ width: '9.5rem', flex: '0 0 9.5rem' }}
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={episodes.length <= 1}
            onClick={() => onChange(episodes.filter((_, j) => j !== i))}
            aria-label={`Bỏ tập ${firstNumber + i}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ))}
      <p className="text-[11px] text-muted-foreground pl-10">Hạn Hãng phim phải giao: ngày Hãng phim phải giao tập (bắt buộc, không trước hôm nay).</p>
      <Button type="button" size="sm" variant="secondary" onClick={addEpisode} disabled={episodes.length >= MAX_EPISODES_PER_SEASON}>
        Thêm tập
      </Button>
      {episodes.length >= MAX_EPISODES_PER_SEASON && <p className="text-[11px] text-muted-foreground">Một mùa có tối đa {MAX_EPISODES_PER_SEASON} tập.</p>}
    </div>
  );
}

