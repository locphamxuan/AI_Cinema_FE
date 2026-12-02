/** The Admin's film management: hearts, plays and Coin earned per movie and episode, with a genre filter. */
import type { FilmFigures, FilmGenreTab } from '@/types/film-report';
import { apiClient } from './apiClient';

export const filmReportService = {
  genres: () => apiClient.get<FilmGenreTab[]>('/admin/films/genres'),
  movies: (genreId?: string) =>
    apiClient.get<FilmFigures[]>(genreId ? `/admin/films?genreId=${encodeURIComponent(genreId)}` : '/admin/films'),
  /** The Admin reprices a listed episode (BE PATCH /admin/episodes/:id/coin-price, in the Admin range). */
  setPrice: (episodeId: string, coinPrice: number) =>
    apiClient.patch<unknown>(`/admin/episodes/${encodeURIComponent(episodeId)}/coin-price`, { coinPrice }),
  /** The Admin makes a listed episode free for members. */
  setFree: (episodeId: string) =>
    apiClient.patch<unknown>(`/admin/episodes/${encodeURIComponent(episodeId)}/access-flags`, { isFreeForMember: true }),
};
