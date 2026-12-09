/** The regulatory AI label report (BE src/modules/platform/compliance-report). */

export interface AiLabelReportEvent {
  id: string;
  at: string;
  action: string;
  /** How a regulator reads the event, in Vietnamese. */
  actionLabel: string;
  /** null for the system (a scheduled release). */
  actorName: string | null;
  actorRole: string | null;
  movieId: string | null;
  movieTitle: string | null;
  episodeId: string | null;
  episodeNumber: number | null;
  labelType: string | null;
  labelText: string | null;
  policyVersion: string | null;
  legalBasis: string | null;
  detail: string | null;
}

export interface PublishedLabelProblem {
  episodeId: string;
  episodeNumber: number;
  movieId: string;
  movieTitle: string;
  missing: string;
}

export interface AiLabelReport {
  range: { from: string; to: string };
  summary: {
    labelsApplied: number;
    labelsPublished: number;
    labelsWithdrawn: number;
    compliancePassed: number;
    complianceFailed: number;
    publishedEpisodes: number;
    publishedWithValidLabel: number;
  };
  publishedWithoutValidLabel: PublishedLabelProblem[];
  events: AiLabelReportEvent[];
}

export interface AiLabelReportFilter {
  /** YYYY-MM-DD, a Vietnam day. */
  from: string;
  to: string;
}
