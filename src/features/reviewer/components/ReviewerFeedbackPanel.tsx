'use client';

import { FinalFilmPanel } from '@/features/production/components/episode/FinalFilmPanel';
import { PublishPanel } from '@/features/production/components/episode/PublishPanel';
import { ReviewPanel, ReviewStages } from '@/features/production/components/episode/ReviewPanel';
import type { ProjectCapabilities } from '@/features/production/lib/capabilities';
import { DELIVERY_PROJECT, isIn } from '@/features/production/lib/capabilities';
import type { Episode, MovieStatus, ReviewSheet } from '@/types/production';

/** Right column of the audit desk: the review sheet only - duration, the studio's AI disclosure, approve or send back. */
export function ReviewerFeedbackPanel({
  sheet,
  canAct,
  onChanged,
}: {
  sheet: ReviewSheet | null;
  canAct: boolean;
  onChanged: () => Promise<void>;
}) {
  return (
    <aside aria-label="Phiếu duyệt" className="w-full lg:w-[400px] xl:w-[440px] shrink-0 h-full border-t lg:border-t-0 lg:border-l border-border bg-card p-4 sm:p-5 space-y-5 overflow-y-auto">
      {sheet ? (
        <ReviewPanel sheet={sheet} canAct={canAct} onChanged={onChanged} withStages={false} />
      ) : (
        <p className="text-xs text-muted-foreground">Phiếu duyệt hiện ra khi bản phim đã xử lý xong.</p>
      )}
    </aside>
  );
}

/**
 * Below the script on the audit desk: the same real actions as the episode page - AI label, compliance, the Final
 * Film confirmation, then the Xu price and release.
 */
export function ReviewerStagePanels({
  sheet,
  episode,
  heading,
  projectStatus,
  caps,
  unfinished,
  onChanged,
}: {
  sheet: ReviewSheet | null;
  episode: Episode;
  /** "Mùa 3 · Tập 2: …", as the audit desk names the episode. */
  heading: string;
  projectStatus: MovieStatus;
  caps: ProjectCapabilities;
  /** Other episodes still unfinished: the release waits for them here as on the episode page (04/12/2026). */
  unfinished: string[];
  onChanged: () => Promise<void>;
}) {
  const delivering = isIn(projectStatus, DELIVERY_PROJECT);
  return (
    <div className="space-y-5">
      {sheet && <ReviewStages sheet={sheet} canAct={caps.review && delivering} onChanged={onChanged} />}
      <FinalFilmPanel episode={episode} heading={heading} canConfirm={caps.review && delivering} canSendBack={caps.publish} onChanged={onChanged} />
      <PublishPanel
        episode={episode}
        heading={heading}
        projectStatus={projectStatus}
        canPrice={caps.price}
        canPublish={caps.publish}
        unfinished={unfinished}
        onChanged={onChanged}
      />
    </div>
  );
}
