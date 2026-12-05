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

/** "Tập 10" is the name the system gives a new episode by its film-wide number; it says nothing next to the place. */
export function isPlaceholderEpisodeTitle(title: string | null | undefined): boolean {
  return !title?.trim() || /^tập\s*\d+$/i.test(title.trim());
}

interface SeasonOfEpisodes {
  id: string;
  seasonNumber: number;
  episodes: { id: string; episodeNumber: number }[];
}

/** Where an episode sits as people count it: "Mùa 3 · Tập 2" in a multi-season film, else "Tập 2". */
export function episodePlace(
  project: { projectType: MovieProjectType | null | undefined; seasons: SeasonOfEpisodes[] },
  episode: { id: string; seasonId?: string; episodeNumber: number },
): string {
  const season = project.seasons.find((s) => s.id === episode.seasonId);
  if (!season) return `Tập ${episode.episodeNumber}`;
  const place = `Tập ${episodeOrdinal(season, episode.id)}`;
  return project.projectType === 'MULTI_SEASON' ? `Mùa ${season.seasonNumber} · ${place}` : place;
}

/** The place, followed by the episode's own title when it has a real one. */
export function episodeHeading(place: string, title: string | null | undefined): string {
  return isPlaceholderEpisodeTitle(title) ? place : `${place}: ${title!.trim()}`;
}
