/** MF-1 (movie project management & publishing) as the NestJS API returns it; dates are ISO strings. */
import type {
  AgeRating,
  EpisodeStatus,
  MediaIngestStatus,
  MovieProjectType,
  MovieStatus,
  SeasonStatus,
  UserRole,
} from './production-enums';
import type { CostSummary } from './cost';
import type { Person, Studio, StudioHandoff } from './production-studio';

export * from './production-enums';
export * from './production-media';
export * from './production-requests';
export * from './production-studio';
export * from './cost';
export * from './script';

export interface Genre {
  id: string;
  name: string;
  description?: string | null;
  /** Set once the Admin stops offering the genre; films that have it keep it. */
  archivedAt?: string | null;
  /** Films (any status) carrying the genre; sent by GET /genres. */
  movieCount?: number;
}

/** Which genres GET /genres lists: active (pickers, the default), archived, or all (the Admin catalog). */
export type GenreStatus = 'active' | 'archived' | 'all';

/** nestjs-paginate page. */
export interface Page<T> {
  data: T[];
  meta: { totalItems: number; currentPage: number; totalPages: number; itemsPerPage: number };
}

export interface ProjectSummary {
  id: string;
  projectType: MovieProjectType | null;
  title: string;
  status: MovieStatus;
  posterUrl: string | null;
  studio: Studio | null;
  managerId: string;
  manager: Person;
  updatedAt: string;
  /** Newest change of the project: its latest content event, else its own update time. */
  lastActivityAt: string;
  createdAt: string;
  _count: { episodes: number };
}

export interface LatestMedia {
  id: string;
  version: number;
  ingestStatus: MediaIngestStatus;
  durationSeconds: number | null;
}

export interface Episode {
  id: string;
  movieId: string;
  seasonId: string;
  episodeNumber: number;
  title: string;
  /** The episode script, for the studio only (2026-12-01). */
  script: string | null;
  thumbnailUrl: string | null;
  status: EpisodeStatus;
  targetDurationSeconds: number;
  /** The day the Content Manager wants the studio to deliver; null only on very old episodes. */
  deliveryDeadline: string | null;
  /** The studio's due date, set when the episode is handed off (BR-38). */
  dueDate: string | null;
  approvedMediaAssetId: string | null;
  coinPrice: number | null;
  isFreeForMember?: boolean;
  /** The Content Manager confirmed this version as the Final Film; only then may it be published. */
  finalConfirmedAt: string | null;
  finalConfirmedById: string | null;
  /** Why the Final Film confirmation was last withdrawn; cleared on the next confirmation. */
  finalRejectionNote: string | null;
  revisionStartedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Latest delivered version, if any. */
  mediaAssets: LatestMedia[];
}

export interface Season {
  id: string;
  seasonNumber: number;
  title: string | null;
  status: SeasonStatus;
  /** The day the season is released. */
  releaseStartDate: string | null;
  episodes: Episode[];
}

/** IDEA travels with the studio brief; SYNOPSIS backs the summary viewers read; SCRIPT is one episode's script. */
export type IdeaFilePurpose = 'IDEA' | 'SYNOPSIS' | 'SCRIPT';

export interface IdeaFile {
  id: string;
  fileName: string;
  purpose: IdeaFilePurpose;
  /** The episode of a SCRIPT file. */
  episodeId?: string | null;
  version: number;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface RevisionSummary {
  episodeCount: number;
  bySeason: { seasonNumber: number; episodeNumbers: number[] }[];
}

/** The poster image a studio sent for the movie: its file name and when (the file itself is downloaded). */
export interface StudioPoster {
  fileName: string;
  uploadedAt: string;
}

export interface ProjectDetail {
  id: string;
  projectType: MovieProjectType | null;
  title: string;
  ideaDescription: string;
  synopsis: string | null;
  ageRating: AgeRating | null;
  releaseYear: number | null;
  status: MovieStatus;
  posterUrl: string | null;
  /** The poster image the studio sent with its film, or null before it sends one. */
  studioPoster?: StudioPoster | null;
  managerId: string;
  manager: Person;
  studio: Studio | null;
  /** Why the project was stopped early (before or after its contract was signed); null when it was not. */
  stopReason?: string | null;
  stoppedAt?: string | null;
  handedOffAt: string | null;
  completedAt: string | null;
  /** When "Hoàn tất kịch bản" sent the studio its contract; null before. */
  scriptCompletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  genres: Genre[];
  seasons: Season[];
  ideaFiles: IdeaFile[];
  studioHandoffs: StudioHandoff[];
  /** Budget, committed and left, in VND (BR-46). */
  cost: CostSummary;
  revision: RevisionSummary;
}

export interface ProjectEvent {
  id: string;
  action: string;
  entityType: string;
  actorType: string;
  payload: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; fullName: string; role: UserRole } | null;
}

export interface PlatformSettings extends Partial<ContractPartySettings> {
  coinRateVnd: number;
  episodeCoinPriceMin: number;
  episodeCoinPriceMax: number;
  playbackHeartbeatTimeoutSeconds: number;
  subscriptionCancelWindowHours: number;
  planRenewalGraceHours: number;
  newMemberBonusCoins: number;
  coinTopUpMinVnd: number;
  coinTopUpMaxVnd: number;
  refundOnRemoval: boolean;
  /** Studio revenue shares a new contract prints, and the most an offer may propose (whole %, 11/12/2026). */
  defaultSvodSharePercent: number;
  defaultTvodSharePercent: number;
  maxSvodSharePercent: number;
  maxTvodSharePercent: number;
  updatedAt?: string;
}

/** Bên A of the production contract, kept in the settings (MF-1); an empty one prints as a blank. */
export interface ContractPartySettings {
  contractCompanyName: string | null;
  contractAddress: string | null;
  contractTaxCode: string | null;
  contractPhone: string | null;
  contractEmail: string | null;
  contractBankAccount: string | null;
  contractRepresentative: string | null;
  contractRepresentativeTitle: string | null;
  contractPlace: string | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
  payload?: Record<string, unknown> | null;
}
