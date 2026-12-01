/** Enums of the MF-1 API, spelled as the Prisma schema spells them. */

/** STUDIO (MF-1, 07/11/2026): a partner studio's login, used on Studio Web only. */
export type UserRole = 'MEMBER' | 'CONTENT_MANAGER' | 'STUDIO' | 'STAFF' | 'ADMIN';

/** DELETED never reaches the web: the API leaves a deleted movie out of every answer. */
export type MovieStatus = 'DRAFT' | 'IN_PRODUCTION' | 'COMPLETED' | 'UNDER_REVISION' | 'STOPPED' | 'CANCELLED' | 'REMOVED';
export const MOVIE_PROJECT_TYPES = ['FEATURE_FILM', 'EPISODIC_SERIES', 'MULTI_SEASON'] as const;
export type MovieProjectType = (typeof MOVIE_PROJECT_TYPES)[number];

export const MOVIE_PROJECT_TYPE_LABEL: Record<MovieProjectType, string> = {
  FEATURE_FILM: 'Phim trọn bộ',
  EPISODIC_SERIES: 'Phim nhiều tập',
  MULTI_SEASON: 'Phim nhiều mùa',
};

export function isMovieProjectType(value: string): value is MovieProjectType {
  return MOVIE_PROJECT_TYPES.some((type) => type === value);
}

/** Middle tier Episode → Season → Movie; rolled up by the backend from the episodes. */
export type SeasonStatus = 'DRAFT' | 'IN_PRODUCTION' | 'COMPLETED' | 'UNDER_REVISION';

export type EpisodeStatus =
  | 'DRAFT'
  | 'AWAITING_MEDIA'
  | 'PROCESSING'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'LABELED'
  | 'COMPLIANCE_PASSED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'UNPUBLISHED';

export type MediaSourceMethod = 'UPLOAD' | 'HLS_URL' | 'REMOTE_FILE';
export type MediaIngestStatus = 'PENDING' | 'DOWNLOADING' | 'TRANSCODING' | 'VALIDATING' | 'READY' | 'FAILED' | 'SUPERSEDED';
export type JobStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
export type LabelType = 'AI_GENERATED' | 'AI_EDITED' | 'AI_ASSISTED';
export type LabelLocation = 'TOP_RIGHT' | 'TOP_LEFT' | 'BOTTOM_RIGHT' | 'BOTTOM_LEFT' | 'INTRO_NOTICE';
export type ReviewDecision = 'APPROVED' | 'CHANGES_REQUESTED';
export type ComplianceCheckType = 'AI_LABEL_PRESENCE' | 'DECREE_142_NOTICE' | 'CONTENT_SAFETY' | 'REAL_PERSON_LIKENESS';
export type ComplianceResult = 'PENDING' | 'PASS' | 'FAIL';
export type StudioMilestoneStatus =
  | 'BRIEF_SENT'
  | 'STUDIO_ACCEPTED'
  | 'IN_PROGRESS'
  | 'DELIVERED'
  | 'STUDIO_DECLINED'
  | 'SUPERSEDED';
export type HandoffMaterialKind = 'BRIEF' | 'SCRIPT' | 'REFERENCE' | 'OTHER';
export type UnpublishMode = 'REVISION' | 'REMOVAL';
export type UnpublishReason = 'MANUAL' | 'COMPLIANCE_ISSUE' | 'BROKEN_SOURCE';
/** The only age rating (owner, 2026-12-01): T18 marks an adults-only film; none means any member may watch. */
export type AgeRating = 'T18';
