/**
 * What the studios earn on episode unlocks (BE src/modules/platform/finance/commission). Every amount is whole VND.
 * Whether it was paid is tracked outside the system (owner, 12/12/2026).
 */
import type { FilmFinance } from './finance';

/** One episode's unlocks since it was published, under the contract that delivered it. */
export interface EpisodeCommission {
  episodeId: string;
  episodeNumber: number;
  /** Its season and its place in that season (BE 13/12/2026). */
  seasonNumber: number;
  seasonEpisodeNumber: number;
  /** A multi-season film: its episodes read "Mùa S · Tập N". */
  multiSeason: boolean;
  episodeTitle: string;
  contractId: string;
  commissionPercent: number;
  unlockCount: number;
  grossVnd: number;
  refundVnd: number;
  netVnd: number;
  commissionVnd: number;
}

/** "Mùa 2 · Tập 1" for a multi-season film, "Tập 3" otherwise: the episode counted within its season. */
export const episodeLabel = (e: Pick<EpisodeCommission, 'seasonNumber' | 'seasonEpisodeNumber' | 'multiSeason'>) =>
  e.multiSeason ? `Mùa ${e.seasonNumber} · Tập ${e.seasonEpisodeNumber}` : `Tập ${e.seasonEpisodeNumber}`;

/** What one studio earned on one film from episode unlocks. */
export interface FilmCommission {
  movieId: string;
  movieTitle: string;
  studioId: string;
  studioName: string;
  /** The commissions of the contracts that delivered its episodes, usually one. */
  commissionPercents: number[];
  unlockCount: number;
  grossVnd: number;
  refundVnd: number;
  netVnd: number;
  commissionVnd: number;
  episodes: EpisodeCommission[];
}

/** RS-13: the Content Manager's read-only view of a project. */
export interface ProjectFinance {
  film: FilmFinance | null;
  commissions: FilmCommission[];
}
