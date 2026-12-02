import type { MovieProjectType } from '@/types/production-enums';

/**
 * The name of a season follows the film format chosen when the project was created, never its episode count:
 * a feature film is one whole film, a series without seasons is its episode list, and every season of a
 * multi-season film is "Mùa N" even when it holds a single episode.
 */
export function seasonName(seasonNumber: number, projectType: MovieProjectType | null | undefined): string {
  if (projectType === 'FEATURE_FILM') return 'Phim trọn bộ';
  if (projectType === 'EPISODIC_SERIES') return 'Danh sách tập';
  return `Mùa ${seasonNumber}`;
}

/** The season name plus its title when the title says something the name does not. */
export function seasonLabel(
  seasonNumber: number,
  projectType: MovieProjectType | null | undefined,
  title?: string | null,
): string {
  const name = seasonName(seasonNumber, projectType);
  const plain = !title || title === `Mùa ${seasonNumber}` || title === `Phần ${seasonNumber}`;
  return plain ? name : `${name} - ${title}`;
}

/** Episodes are numbered across the whole film in the database; people count them within their season. */
export function episodeOrdinal(season: { episodes: { id: string; episodeNumber: number }[] }, episodeId: string): number {
  const sorted = [...season.episodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
  return sorted.findIndex((episode) => episode.id === episodeId) + 1;
}
