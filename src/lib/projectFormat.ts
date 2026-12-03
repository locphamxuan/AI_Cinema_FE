import { MOVIE_PROJECT_TYPE_LABEL, type MovieProjectType } from '@/types/production-enums';

interface PlannedSeason {
  episodes: unknown[];
}

/**
 * What the episode list adds, from the film format chosen when the project was created (owner, 04/12/2026): a film of
 * several seasons adds seasons ("Mùa 1, 2…"), a feature film its single episode, a series as many episodes as it needs.
 */
export function structureAction(
  projectType: MovieProjectType | null | undefined,
  seasons: PlannedSeason[],
): { kind: 'season' | 'episode'; label: string; full: boolean } {
  if (projectType === 'MULTI_SEASON') return { kind: 'season', label: 'Thêm mùa', full: false };
  const episodes = seasons.reduce((sum, season) => sum + season.episodes.length, 0);
  if (projectType === 'FEATURE_FILM') return { kind: 'episode', label: 'Thêm tập phim', full: episodes >= 1 };
  return { kind: 'episode', label: 'Thêm tập', full: false };
}

/** Why the seasons and episodes already planned do not fit a format, or null when they do (BE assertFormatAllows). */
export function formatMisfit(projectType: MovieProjectType, seasons: PlannedSeason[]): string | null {
  if (projectType !== 'MULTI_SEASON' && seasons.length > 1) {
    return `Dự án đang có ${seasons.length} mùa; ${MOVIE_PROJECT_TYPE_LABEL[projectType].toLocaleLowerCase('vi')} chỉ có một.`;
  }
  const most = Math.max(0, ...seasons.map((season) => season.episodes.length));
  if (projectType === 'FEATURE_FILM' && most > 1) return `Dự án đang có ${most} tập; phim trọn bộ chỉ có một tập.`;
  return null;
}
