import { PERMISSION, type PermissionKey } from '@/lib/permissions';
import type { ContractStatus } from '@/types/contract';
import type { EpisodeStatus, MovieStatus, StudioHandoff } from '@/types/production';

/** Same groups as the backend's project-rules.ts, so buttons only show when the API would accept them. */
export const OPEN_PROJECT: MovieStatus[] = ['DRAFT', 'IN_PRODUCTION'];
export const DELIVERY_PROJECT: MovieStatus[] = ['IN_PRODUCTION', 'UNDER_REVISION'];
export const EDITABLE_PROJECT: MovieStatus[] = [...OPEN_PROJECT, 'COMPLETED', 'UNDER_REVISION'];
export const RELEASING_PROJECT: MovieStatus[] = [...DELIVERY_PROJECT, 'COMPLETED'];
/** What the Admin may delete (BE ProjectDeletionService): never released, or every episode taken down for good. */
export const DELETABLE_PROJECT: MovieStatus[] = ['DRAFT', 'CANCELLED', 'STOPPED', 'REMOVED'];

export const BEFORE_APPROVAL_EPISODE: EpisodeStatus[] = ['DRAFT', 'AWAITING_MEDIA', 'PROCESSING', 'IN_REVIEW', 'CHANGES_REQUESTED'];
export const REVIEWED_EPISODE: EpisodeStatus[] = ['APPROVED', 'LABELED', 'COMPLIANCE_PASSED'];
export const RELEASABLE_EPISODE: EpisodeStatus[] = ['COMPLIANCE_PASSED', 'UNPUBLISHED', 'SCHEDULED'];

/** Contract rounds still being negotiated (BE OPEN_CONTRACT_STATUSES); a project has at most one at a time. */
const OPEN_CONTRACT: ContractStatus[] = ['SENT', 'STUDIO_SIGNED', 'ADMIN_COUNTERED'];

/**
 * The round a hand-off waits on: after a studio change the new hand-off stays BRIEF_SENT until its contract is
 * signed (BE contract-handoff.service). Null once it started, or for a hand-off with no open round.
 */
export function waitingRound(handoff: Pick<StudioHandoff, 'milestoneStatus' | 'contracts'>) {
  if (handoff.milestoneStatus !== 'BRIEF_SENT') return null;
  return [...(handoff.contracts ?? [])].reverse().find((c) => isIn(c.status, OPEN_CONTRACT)) ?? null;
}

/** Notes on the idea are written while the project is open or being fixed (BE project-note.service). */
export const NOTE_PROJECT: MovieStatus[] = [...OPEN_PROJECT, 'UNDER_REVISION'];
/** The script is written, checked and finalised while the project is a DRAFT (BE script.service). */
export const SCRIPT_PROJECT: MovieStatus[] = ['DRAFT'];

export interface ProjectCapabilities {
  /** The Content Manager in charge of the project (2026-11-28: one per project, end to end). */
  owner: boolean;
  /** Structure, deadlines, studio change: the Content Manager in charge. */
  manage: boolean;
  /** Create projects: a Content Manager. */
  create: boolean;
  /** Reassign the Content Manager or cancel the project as oversight: the Admin. */
  oversee: boolean;
  /** Set and correct the production budget (VND): the Content Manager in charge. */
  costAdjust: boolean;
  /** Send, sign or counter-propose a contract round: the Content Manager in charge. */
  contractManage: boolean;
  /** Download the signed contract PDFs. */
  contractDocuments: boolean;
  /** Download the poster image the studio sent. */
  studioPoster: boolean;
  /** Upload or replace the poster. */
  posterUpload: boolean;
  /** Write the script and make it final: the Content Manager in charge. */
  scriptWrite: boolean;
  scriptApprove: boolean;
  ingest: boolean;
  /** Review films, label them, check compliance and confirm the Final Film. */
  review: boolean;
  /** Set the Coin price (inside the Admin range) and the free flags of an episode. */
  price: boolean;
  /** Publish, schedule, take down or send back the Final Film. */
  publish: boolean;
  /** Cancel the project while no episode was published: its Content Manager or the overseeing Admin (BR-39). */
  canCancel: boolean;
  /** Permanently delete the project and its movie (sensitive): the Admin. */
  canDelete: boolean;
  /** Write in the project notes: the Content Manager in charge and the Admins who read every project. */
  note: boolean;
  status: MovieStatus;
}

export function projectCapabilities(
  project: { status: MovieStatus; managerId: string },
  userId: string | undefined,
  can: (p: PermissionKey) => boolean,
): ProjectCapabilities {
  const owner = !!userId && project.managerId === userId;
  const mine = (key: PermissionKey) => owner && can(key);
  const oversee = can(PERMISSION.PROJECT_OVERSEE);
  return {
    owner,
    manage: mine(PERMISSION.PROJECT_MANAGE),
    create: can(PERMISSION.PROJECT_CREATE),
    oversee,
    costAdjust: mine(PERMISSION.COST_ADJUST),
    contractManage: mine(PERMISSION.CONTRACT_MANAGE),
    contractDocuments: can(PERMISSION.CONTRACT_DOCUMENT_READ),
    studioPoster: mine(PERMISSION.PROJECT_MANAGE) || can(PERMISSION.PROJECT_READ_ALL),
    posterUpload: mine(PERMISSION.PROJECT_MANAGE),
    scriptWrite: mine(PERMISSION.SCRIPT_WRITE),
    scriptApprove: mine(PERMISSION.SCRIPT_APPROVE),
    ingest: mine(PERMISSION.MEDIA_INGEST),
    review: mine(PERMISSION.CONTENT_REVIEW),
    price: mine(PERMISSION.EPISODE_PRICE),
    publish: mine(PERMISSION.EPISODE_PUBLISH),
    canCancel: mine(PERMISSION.PROJECT_MANAGE) || oversee,
    canDelete: can(PERMISSION.MOVIE_DELETE),
    note: owner || can(PERMISSION.PROJECT_READ_ALL),
    status: project.status,
  };
}

export type ProjectTabKey =
  | 'overview'
  | 'script'
  | 'episodes'
  | 'studio'
  | 'fee'
  | 'contract'
  | 'activity';

/**
 * Tabs a reader of the project sees. Contracts are listed for anyone who reads the project (BE GET
 * /projects/:id/contracts); only its Content Manager negotiates.
 */
export function isProjectTabVisible(key: ProjectTabKey, can: (p: PermissionKey) => boolean): boolean {
  switch (key) {
    case 'studio':
      return can(PERMISSION.PROJECT_MANAGE) || can(PERMISSION.PROJECT_READ_ALL);
    case 'fee':
      return can(PERMISSION.COST_ADJUST) || can(PERMISSION.PROJECT_READ_ALL);
    default:
      return true;
  }
}

export function isIn<T>(value: T, list: readonly T[]): boolean {
  return list.includes(value);
}
