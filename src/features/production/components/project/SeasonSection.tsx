'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getTodayDateString } from '@/lib/dateUtils';
import { episodeOrdinal, seasonLabel, seasonName } from '@/lib/seasonLabel';
import { structureWording } from '@/lib/projectFormat';
import type { Episode, Season } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { BEFORE_APPROVAL_EPISODE, OPEN_PROJECT, isIn } from '../../lib/capabilities';
import { formatDay, formatDuration, formatNumber } from '@/lib/format';
import { EPISODE_STATUS, INGEST_STATUS } from '../../lib/labels';
import { seasonProgress } from '../../lib/seasonProgress';
import { productionPaths } from '../../lib/routes';
import { CARD, Empty, StatusPill } from '@/components/data/ui';
import { MAX_EPISODES_PER_SEASON } from '../shared/EpisodeRowsEditor';
import { useProject } from './ProjectContext';
import { productionService } from '@/services/productionService';

/** Every version of media the studio delivered for one episode. */
function Submissions({ episode }: { episode: Episode }) {
  const versions = useResource(`media:${episode.id}`, () => productionService.listMedia(episode.id));
  if (versions.loading && !versions.data) return <p className="text-muted-foreground">Đang tải bản phim…</p>;
  if (!versions.data?.length) return <p className="text-muted-foreground">Chưa có bản phim nào.</p>;
  return (
    <ul className="space-y-1">
      {versions.data.map((media) => (
        <li key={media.id} className="flex flex-wrap gap-x-3 text-muted-foreground">
          <span className="font-medium">Bản {media.version}</span>
          <span>{INGEST_STATUS[media.ingestStatus].label}</span>
          <span>{media.submittedBy.fullName}</span>
          {media.studioHandoff && <span>Hãng phim: {media.studioHandoff.studio.name}</span>}
          <span>{formatDuration(media.durationSeconds)}</span>
        </li>
      ))}
    </ul>
  );
}

/** One season: status and release window, then its episodes (Mentor 14/10, §4.1.10). */
export function SeasonSection({
  season,
  onAddEpisode,
  onEditSeason,
  onEditEpisode,
}: {
  season: Season;
  onAddEpisode: () => void;
  onEditSeason: () => void;
  onEditEpisode: (episode: Episode) => void;
}) {
  const { project, caps, base, reload } = useProject();
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Episode | null>(null);
  const { busy, run } = useAction({ onStale: reload });
  const plan = caps.manage && isIn(project.status, OPEN_PROJECT) && !project.scriptCompletedAt;
  const today = getTodayDateString();
  const progress = seasonProgress(season);
  const wording = structureWording(project.projectType);
  const feature = project.projectType === 'FEATURE_FILM';
  // A feature film has one part, so its row is "phim" and carries no number (structureWording).
  const itemName = (episode: Episode) => (feature ? 'phim' : `tập ${episode.episodeNumber}`);
  // A Token price only matters once the Admin prices an episode; while the project is being made it is noise.
  const priced = season.episodes.some((ep) => ep.coinPrice != null);
  // An episode added by mistake goes while the structure is still planned (owner, 04/12/2026).
  const remove = async (episode: Episode) => {
    if (await run(() => productionService.deleteEpisode(episode.id), `Đã xoá ${wording.item}`)) {
      setRemoving(null);
      await reload();
    }
  };

  return (
    <section className={`${CARD} overflow-hidden`} aria-label={seasonName(season.seasonNumber, project.projectType)}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-border bg-muted/60">
        <div className="min-w-0 space-y-1">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
            {seasonLabel(season.seasonNumber, project.projectType, season.title)}
            <StatusPill label={progress.label} tone={progress.tone} />
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {season.releaseStartDate ? `Phát hành vào ${formatDay(season.releaseStartDate)}` : 'Chưa đặt ngày phát hành'}
          </p>
        </div>
        <div className="flex gap-1">
          {plan && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={onEditSeason}
                aria-label={`Sửa ${seasonName(season.seasonNumber, project.projectType).toLocaleLowerCase('vi')}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </Button>
              {/* A feature film or series adds its episodes from the tab's own button; each season of a multi-season film here. */}
              {project.projectType === 'MULTI_SEASON' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onAddEpisode}
                  disabled={season.episodes.length >= MAX_EPISODES_PER_SEASON}
                  title={season.episodes.length >= MAX_EPISODES_PER_SEASON ? `Một mùa có tối đa ${MAX_EPISODES_PER_SEASON} tập` : undefined}
                >
                  Thêm tập
                </Button>
              )}
            </>
          )}
        </div>
      </header>
      {season.episodes.length === 0 ? (
        <Empty>{project.projectType === 'MULTI_SEASON' ? 'Mùa này chưa có tập.' : wording.empty}</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-muted-foreground text-left bg-muted/60">
              <tr>
                <th className="px-3 py-2 font-medium w-10">#</th>
                <th className="px-3 py-2 font-medium">{wording.column}</th>
                <th className="px-3 py-2 font-medium">Trạng thái</th>
                {priced && <th className="px-3 py-2 font-medium hidden sm:table-cell text-right">Giá Xu</th>}
                <th className="px-3 py-2 font-medium hidden md:table-cell">Hạn Hãng phim phải giao</th>
                <th className="px-2 py-2 w-24" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {season.episodes.map((ep) => {
                const overdue = !!ep.deliveryDeadline && ep.deliveryDeadline.slice(0, 10) < today && isIn(ep.status, ['AWAITING_MEDIA', 'CHANGES_REQUESTED']);
                const expanded = open === ep.id;
                return (
                  <Fragment key={ep.id}>
                    <tr className="hover:bg-muted/60">
                      <td className="px-3 py-2.5 text-muted-foreground">{episodeOrdinal(season, ep.id)}</td>
                      <td className="px-3 py-2.5">
                        <Link href={productionPaths.episode(base, project.id, ep.id)} className="font-medium text-foreground hover:underline">
                          {ep.title}
                        </Link>
                        {ep.revisionStartedAt && <span className="ml-2 text-xs text-warning">đang sửa</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusPill {...EPISODE_STATUS[ep.status]} />
                        {ep.status === 'COMPLIANCE_PASSED' && ep.finalConfirmedAt && (
                          <span className="block mt-0.5 text-[11px] text-success">Phim bản cuối, sẵn sàng phát hành</span>
                        )}
                      </td>
                      {priced && <td className="px-3 py-2.5 hidden sm:table-cell text-right text-muted-foreground">{formatNumber(ep.coinPrice)}</td>}
                      <td className={`px-3 py-2.5 hidden md:table-cell ${overdue ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                        {overdue && 'Quá hạn: '}
                        {ep.deliveryDeadline ? formatDay(ep.deliveryDeadline) : <span className="text-warning">Chưa đặt</span>}
                      </td>
                      <td className="px-2 py-2.5 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setOpen(expanded ? null : ep.id)}
                          aria-expanded={expanded}
                          aria-label={`Các bản phim đã nộp của ${itemName(ep)}`}
                        >
                          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </Button>
                        {plan && isIn(ep.status, BEFORE_APPROVAL_EPISODE) && (
                          <Button size="sm" variant="ghost" onClick={() => onEditEpisode(ep)} aria-label={`Sửa ${itemName(ep)}`}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {plan && (
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRemoving(ep)} aria-label={`Xoá ${itemName(ep)}`}>
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        )}
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-muted/60">
                        <td />
                        <td colSpan={8} className="px-3 py-2.5">
                          <p className="font-semibold text-secondary-foreground mb-1">Các bản phim đã nộp</p>
                          <Submissions episode={ep} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmModal
        open={!!removing}
        title={`Xoá ${wording.item}`}
        description={
          !removing
            ? ''
            : feature
              ? `Xoá "${removing.title}" khỏi dự án. Không hoàn tác được; có thể thêm lại trước khi hoàn tất kịch bản.`
              : `Xoá "${removing.title}" khỏi ${seasonName(season.seasonNumber, project.projectType).toLocaleLowerCase('vi')}. Các tập sau được đánh số lại; không hoàn tác được.`
        }
        confirmLabel={`Xoá ${wording.item}`}
        danger
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && void remove(removing)}
      />
    </section>
  );
}
