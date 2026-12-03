import type { EpisodeStatus } from '@/types/production-enums';
import type { Season } from '@/types/production';
import { SEASON_STATUS } from './labels';

type Tone = (typeof SEASON_STATUS)[keyof typeof SEASON_STATUS]['tone'];

/** Statuses of an episode the studio has delivered and AI Cinema accepted. */
const ACCEPTED: EpisodeStatus[] = ['APPROVED', 'LABELED', 'COMPLIANCE_PASSED', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED'];
/** Statuses of an episode the studio has delivered, accepted or not yet. */
const DELIVERED: EpisodeStatus[] = [...ACCEPTED, 'PROCESSING', 'IN_REVIEW', 'CHANGES_REQUESTED'];

export interface SeasonProgress {
  label: string;
  tone: Tone;
  /** Episodes delivered and accepted, out of `total`. */
  accepted: number;
  delivered: number;
  total: number;
}

/**
 * Where a season really stands (03/12/2026): the stored season status only says DRAFT / IN_PRODUCTION, so the
 * label follows its episodes — waiting on the studio, being reviewed, all accepted, or released.
 */
export function seasonProgress(season: Pick<Season, 'status' | 'episodes'>): SeasonProgress {
  const total = season.episodes.length;
  const count = (list: EpisodeStatus[]) => season.episodes.filter((e) => list.includes(e.status)).length;
  const accepted = count(ACCEPTED);
  const delivered = count(DELIVERED);
  const published = count(['PUBLISHED']);
  const base = { accepted, delivered, total };

  if (total > 0 && count(['UNPUBLISHED']) === total) return { ...base, label: 'Đã gỡ', tone: 'rose' };
  if (season.status === 'DRAFT' || season.status === 'UNDER_REVISION') return { ...base, ...SEASON_STATUS[season.status] };
  if (total > 0 && published === total) return { ...base, label: 'Đã phát hành', tone: 'emerald' };
  if (season.status === 'COMPLETED' || (total > 0 && accepted === total)) return { ...base, label: 'Đủ tập đã duyệt', tone: 'emerald' };
  if (delivered === 0) return { ...base, label: 'Chờ Hãng phim giao', tone: 'neutral' };
  return { ...base, label: `Đang duyệt · ${accepted}/${total} tập đã duyệt`, tone: 'purple' };
}

/** Statuses of an episode that no longer holds a release back (BE publication.service, 03/12/2026). */
const DONE: EpisodeStatus[] = ['COMPLIANCE_PASSED', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED'];

/**
 * Owner, 03/12/2026: nothing of a project goes out before every episode is finished. The other episodes still
 * unfinished, as "Mùa S · Tập N" labels; empty when the episode may be released.
 */
export function unfinishedEpisodes(
  seasons: Pick<Season, 'seasonNumber' | 'episodes'>[],
  exceptEpisodeId: string,
  seasonName: (seasonNumber: number) => string,
): string[] {
  return seasons.flatMap((season) =>
    season.episodes
      .map((ep, i) => ({ ep, n: i + 1 }))
      .filter(({ ep }) => ep.id !== exceptEpisodeId)
      .filter(({ ep }) => !DONE.includes(ep.status) || (ep.status === 'COMPLIANCE_PASSED' && !ep.finalConfirmedAt))
      .map(({ n }) => `${seasonName(season.seasonNumber)} · Tập ${n}`),
  );
}
