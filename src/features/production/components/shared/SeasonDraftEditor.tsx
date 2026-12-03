'use client';

import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import type { NewSeasonInput } from '@/types/production';
import { EpisodeRowsEditor, emptyEpisode, episodesValid, toEpisodeInput, type EpisodeDraft } from './EpisodeRowsEditor';

/** A season as the Content Manager plans it: the day it is released and its episodes (BR-37, BR-60). */
export interface SeasonDraft {
  title: string;
  /** YYYY-MM-DD, optional: the day the season is released. */
  releaseDate: string;
  episodes: EpisodeDraft[];
}

export function emptySeason(number: number): SeasonDraft {
  return { title: `Mùa ${number}`, releaseDate: '', episodes: [emptyEpisode(1)] };
}

export function seasonValid(season: SeasonDraft): boolean {
  return episodesValid(season.episodes, season.releaseDate);
}

export function toSeasonInput(season: SeasonDraft): NewSeasonInput {
  return {
    title: season.title.trim() || undefined,
    ...(season.releaseDate ? { releaseStartDate: season.releaseDate } : {}),
    episodes: season.episodes.map(toEpisodeInput),
  };
}

/** Title, release day and episode rows of one season; `onRemove` shows a remove button. */
export function SeasonDraftEditor({
  season,
  number,
  onChange,
  onRemove,
}: {
  season: SeasonDraft;
  number: number;
  onChange: (season: SeasonDraft) => void;
  onRemove?: () => void;
}) {
  const patch = (changes: Partial<SeasonDraft>) => onChange({ ...season, ...changes });

  return (
    <div className={onRemove ? 'rounded-xl border border-border p-4 space-y-4' : 'space-y-4'}>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_12rem_auto] items-end gap-3">
        <FormField label="Tên mùa">
          <input
            value={season.title}
            onChange={(e) => patch({ title: e.target.value })}
            aria-label={`Tên mùa ${number}`}
            placeholder={`Mùa ${number}`}
            maxLength={255}
            className={fieldInputClass}
          />
        </FormField>
        <FormField label="Phát hành vào ngày">
          <input
            type="date"
            value={season.releaseDate}
            onChange={(e) => patch({ releaseDate: e.target.value })}
            aria-label={`Mùa ${number} phát hành vào ngày`}
            className={fieldInputClass}
          />
        </FormField>
        {onRemove && (
          <Button type="button" variant="ghost" onClick={onRemove} aria-label={`Bỏ mùa ${number}`}>
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className="rounded-lg border border-border bg-muted/40 p-3">
        <EpisodeRowsEditor
          episodes={season.episodes}
          releaseDate={season.releaseDate || undefined}
          onChange={(episodes) => patch({ episodes })}
        />
      </div>
    </div>
  );
}
