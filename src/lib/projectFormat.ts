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
  const { add } = structureWording(projectType);
  if (projectType === 'MULTI_SEASON') return { kind: 'season', label: add, full: false };
  const episodes = seasons.reduce((sum, season) => sum + season.episodes.length, 0);
  return { kind: 'episode', label: add, full: projectType === 'FEATURE_FILM' && episodes >= 1 };
}

/** The words the project's content tab uses, so a feature film never shows "Mùa" or "Thêm tập". */
export interface StructureWording {
  /** Name of the project tab. */
  tab: string;
  /** What the tab's main button adds. */
  add: string;
  /** What one row of the list is, lower case ("tập", "phim"). */
  item: string;
  /** Column heading of the rows. */
  column: string;
  /** Shown to the Content Manager while nothing is planned yet. */
  empty: string;
}

/**
 * MULTI_SEASON → "Mùa & tập phim"; EPISODIC_SERIES → "Tập phim"; FEATURE_FILM → "Phim". A feature film is modelled
 * as one season holding one episode (BE assertFormatAllows), so it speaks of "phim", never of seasons or episodes.
 * A project without a format yet (older data) keeps the season wording, like `seasonName`.
 */
export function structureWording(projectType: MovieProjectType | null | undefined): StructureWording {
  if (projectType === 'FEATURE_FILM') {
    return { tab: 'Phim', add: 'Thêm phim', item: 'phim', column: 'Phim', empty: 'Chưa có phim.' };
  }
  if (projectType === 'EPISODIC_SERIES') {
    return { tab: 'Tập phim', add: 'Thêm tập', item: 'tập', column: 'Tập', empty: 'Chưa có tập nào.' };
  }
  return { tab: 'Mùa & tập phim', add: projectType === 'MULTI_SEASON' ? 'Thêm mùa' : 'Thêm tập', item: 'tập', column: 'Tập', empty: 'Chưa có mùa nào.' };
}

/** "Phim trọn bộ", "8 tập" or "2 mùa · 16 tập": the structure of the project in a few words. */
export function structureSummary(projectType: MovieProjectType | null | undefined, seasons: PlannedSeason[]): string {
  const episodes = seasons.reduce((sum, season) => sum + season.episodes.length, 0);
  if (projectType === 'FEATURE_FILM') return MOVIE_PROJECT_TYPE_LABEL.FEATURE_FILM;
  if (projectType === 'EPISODIC_SERIES') return `${episodes} tập`;
  return `${seasons.length} mùa · ${episodes} tập`;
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

/** "mùa 1: tập 2, 3; mùa 2: tập 1" in a film of several seasons, "tập 2, 3" in a series, "phim" for a feature film. */
export function revisionScope(
  projectType: MovieProjectType | null | undefined,
  bySeason: { seasonNumber: number; episodeNumbers: number[] }[],
): string {
  if (projectType === 'FEATURE_FILM') return 'phim';
  return bySeason
    .map(({ seasonNumber, episodeNumbers }) => {
      const episodes = `tập ${episodeNumbers.join(', ')}`;
      return projectType === 'EPISODIC_SERIES' ? episodes : `mùa ${seasonNumber}: ${episodes}`;
    })
    .join('; ');
}
