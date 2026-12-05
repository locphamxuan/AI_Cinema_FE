'use client';

import { useEffect, useState } from 'react';
import { episodeHeading, episodePlace, seasonName } from '@/lib/seasonLabel';
import { unfinishedEpisodes } from '../../lib/seasonProgress';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';

import { useAppStore } from '@/store/useAppStore';
import { useCan } from '@/hooks/useCan';
import { productionService } from '@/services/productionService';
import type { MediaAsset } from '@/types/production';
import { useResource } from '@/hooks/useResource';
import { DELIVERY_PROJECT, isIn, projectCapabilities } from '../../lib/capabilities';
import { EPISODE_STATUS } from '../../lib/labels';
import { formatDay, formatDuration } from '@/lib/format';
import { baseFromPath, productionPaths } from '../../lib/routes';
import { ErrorNote, Facts, Loading, Panel, StatusPill } from '@/components/data/ui';
import { FinalFilmPanel } from './FinalFilmPanel';
import { HlsPreview } from './HlsPreview';
import { MediaVersions } from './MediaVersions';
import { PublishPanel } from './PublishPanel';
import { ReviewPanel } from './ReviewPanel';

const POLL_MS = 5_000;
const IN_PROGRESS = ['PENDING', 'DOWNLOADING', 'TRANSCODING', 'VALIDATING'];

const inProgress = (versions: MediaAsset[] | null) => !!versions?.some((v) => IN_PROGRESS.includes(v.ingestStatus));

/**
 * One episode end to end: the versions the studio delivered on Studio Web, review sheet, label, compliance, Final Film and
 * release. Nobody delivers or reprocesses a film here: only the studio does, from its portal.
 */
export function EpisodePage() {
  const { projectId, episodeId } = useParams<{ projectId: string; episodeId: string }>();
  const base = baseFromPath(usePathname());
  const userId = useAppStore((s) => s.user?.id);
  const can = useCan();

  const project = useResource(`project:${projectId}`, () => productionService.getProject(projectId));
  const media = useResource(`media:${episodeId}`, () => productionService.listMedia(episodeId));
  const [picked, setPicked] = useState<string | null>(null);

  const episode = project.data?.seasons.flatMap((s) => s.episodes).find((e) => e.id === episodeId) ?? null;
  const versions = media.data;
  // The version under review: the one picked, else the approved one, else the newest.
  const selectedId = picked ?? episode?.approvedMediaAssetId ?? versions?.[0]?.id ?? null;
  const selected = versions?.find((v) => v.id === selectedId) ?? null;
  const sheet = useResource(selected && selected.ingestStatus === 'READY' ? `sheet:${selected.id}:${episode?.status}` : null, () =>
    productionService.getReviewSheet(selected!.id),
  );

  // Follow processing until every version is ready or failed; then the episode status moved too.
  const processing = inProgress(versions);
  const { reload: reloadMedia } = media;
  const { reload: reloadProject } = project;
  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(() => {
      void reloadMedia();
      void reloadProject();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [processing, reloadMedia, reloadProject]);

  if ((project.loading && !project.data) || (media.loading && !media.data)) return <Loading label="Đang tải tập…" />;
  if (!project.data || !episode) {
    return (
      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        <ErrorNote message={project.error ?? media.error ?? 'Không tìm thấy tập này.'} onRetry={project.reload} />
      </main>
    );
  }

  const caps = projectCapabilities(project.data, userId, can);
  const heading = episodeHeading(episodePlace(project.data, episode), episode.title);
  const delivering = isIn(project.data.status, DELIVERY_PROJECT);
  const refreshAll = async () => {
    await Promise.all([project.reload(), media.reload(), sheet.reload()]);
  };

  return (
    <main className="w-full px-6 lg:px-8 py-6 space-y-6">
      <div className="space-y-2">
        <Link href={productionPaths.project(base, projectId, 'episodes')} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
          {project.data.title}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">
            {heading}
          </h1>
          <StatusPill {...EPISODE_STATUS[episode.status]} />
        </div>
      </div>

      {episode.revisionStartedAt && (
        <p className="flex items-start gap-2 rounded-xl border border-warning/25 bg-warning/10 p-3 text-xs text-warning">
          Tập đã bị gỡ để sửa: người xem thấy thông báo bảo trì, người đã mua vẫn giữ quyền xem. Hãng phim nộp bản sửa trên Cổng hãng phim rồi phát hành lại.
        </p>
      )}

      {/* Top row: the film on the left, what it is and what the studio sent on the right. */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-5">
          {selected?.streamUrl && selected.ingestStatus === 'READY' && (
            <section aria-label="Xem bản phim">
              <HlsPreview src={selected.streamUrl} />
            </section>
          )}
          {selected && selected.ingestStatus !== 'READY' && (
            <Panel title={`Bản ${selected.version}`}>
              <p className="text-xs text-muted-foreground">
                {selected.ingestStatus === 'FAILED'
                  ? 'Bản này xử lý video bị lỗi; Hãng phim cần xử lý lại hoặc nộp bản mới trên Cổng hãng phim.'
                  : 'Hệ thống đang xử lý bản này, trang tự cập nhật.'}
              </p>
            </Panel>
          )}
          {!selected && (
            <Panel title="Chưa có bản phim">
              <p className="text-xs text-muted-foreground">Hãng phim chưa nộp bản nào cho tập này.</p>
            </Panel>
          )}
        </div>

        <div className="lg:col-span-2 space-y-5">
          <Panel title="Thông tin tập">
            <Facts
              stacked
              items={[
                ['Thời lượng mục tiêu', formatDuration(episode.targetDurationSeconds)],
                ['Hạn Hãng phim phải giao', formatDay(episode.deliveryDeadline)],
                ['Hãng phim', project.data.studio?.name ?? '-'],
              ]}
            />
          </Panel>

          <Panel
            title="Các bản Hãng phim đã nộp"
            description={processing ? 'Đang xử lý video…' : 'Hãng phim nộp từng tập trên Cổng hãng phim; Quản lý nội dung duyệt bản ở đây.'}
          >
            <MediaVersions
              versions={versions ?? []}
              selectedId={selectedId}
              approvedId={episode.approvedMediaAssetId}
              onSelect={setPicked}
            />
          </Panel>
        </div>
      </div>

      {/* Everything else, full width below: review sheet, final film, price and release. */}
      <div className="space-y-5">
        {sheet.data && <ReviewPanel sheet={sheet.data} canAct={caps.review && delivering} onChanged={refreshAll} />}
        <FinalFilmPanel
          episode={episode}
          heading={heading}
          canConfirm={caps.review && delivering}
          canSendBack={caps.publish}
          poster={{ set: !!project.data.posterUrl, fromStudio: !!project.data.studioPoster }}
          onChanged={refreshAll}
        />
        <PublishPanel
          episode={episode}
          heading={heading}
          projectStatus={project.data.status}
          canPrice={caps.price}
          canPublish={caps.publish}
          unfinished={unfinishedEpisodes(project.data?.seasons ?? [], episode.id, (n) => seasonName(n, project.data?.projectType))}
          onChanged={refreshAll}
        />
      </div>
    </main>
  );
}
