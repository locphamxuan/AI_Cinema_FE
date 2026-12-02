/** Request bodies of the MF-1 API (the backend DTOs). */
import type { AgeRating, MovieProjectType } from './production-enums';

export interface NewEpisodeInput {
  title: string;
  targetDurationSeconds: number;
  /** YYYY-MM-DD: the day the studio must deliver, set by the Content Manager. */
  deliveryDeadline: string;
  /** YYYY-MM-DD: inside the season's release window and not before the deadline (BR-60). */
  expectedReleaseDate?: string;
  /** The episode script, for the studio only. */
  script?: string;
}

export interface NewSeasonInput {
  title?: string;
  releaseStartDate?: string;
  releaseEndDate?: string;
  episodes: NewEpisodeInput[];
}

export interface UpdateSeasonInput {
  title?: string;
  /** null clears the date. */
  releaseStartDate?: string | null;
  releaseEndDate?: string | null;
}

export interface UpdateEpisodeInput {
  title?: string;
  script?: string | null;
  targetDurationSeconds?: number;
  deliveryDeadline?: string;
  /** null clears the date. */
  expectedReleaseDate?: string | null;
}

export interface CreateProjectInput {
  projectType: MovieProjectType;
  title: string;
  ideaDescription: string;
  genreIds: string[];
  /** Genres the list does not have yet; the backend adds them. */
  genreNames?: string[];
  /** Viewer-facing summary, also needed before the first release. */
  synopsis?: string;
  ageRating?: AgeRating;
  releaseYear?: number;
  /** Active studio of the catalog (BR-59); it may also be picked on the Final Script. */
  studioId?: string;
  /** Production budget (VND, whole thousands): the ceiling of the contract the studio receives. */
  budgetVnd?: number;
  /** Seasons and episodes; usually added later. */
  seasons?: NewSeasonInput[];
}

export interface UpdateProjectInput {
  title?: string;
  ideaDescription?: string;
  genreIds?: string[];
  genreNames?: string[];
  synopsis?: string;
  /** null clears the T18 rating. */
  ageRating?: AgeRating | null;
  releaseYear?: number;
  studioId?: string;
}

export interface StudioInput {
  name: string;
  email: string;
  contactName?: string;
  phone?: string;
  note?: string;
  isActive?: boolean;
}

/** A studio change: the new studio, the season (default: the whole project) and its fee. */
export interface ChangeStudioInput {
  /** Studio typed by hand: a known email reuses that studio, a new one needs `studioName`. */
  studioName?: string;
  studioEmail?: string;
  studioPhone?: string;
  studioId?: string;
  seasonId?: string;
  /** Fixed fee (VND) the brief offers the studio, at most the budget left. */
  offeredFeeVnd: number;
  reason: string;
  /** VND the replaced studio keeps; the rest of its fee returns to the budget. */
  forfeitedVnd?: number;
}

export interface ComplianceInput {
  decree142Notice: { result: 'PASS' | 'FAIL'; failureReason?: string };
  contentSafety: { result: 'PASS' | 'FAIL'; failureReason?: string };
  depictsRealPersonOrEvent: boolean;
  realPersonNote?: string;
}
