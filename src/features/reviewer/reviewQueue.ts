/** The Content Manager's work, derived from the real projects: films to check and projects to manage. */
import type { PipelineEpisode, ProjectPipeline } from '@/services/pipelineService';

export type QueueStage = 'MASTER_AUDIT' | 'STUDIO_REVISING' | 'FINAL_CONFIRMED' | 'PROJECT';
export type QueueFilter = 'all' | 'master' | 'revising' | 'approved';

export interface QueueItem {
  id: string;
  projectId: string;
  title: string;
  /** Null on a project-level item with nothing to review yet. */
  episodeId: string | null;
  episodeNumber: number | null;
  /** How people name the episode: "Mùa 3 · Tập 2" in a multi-season film, "Tập 2 / 12" otherwise; null on a project item. */
  episodeLabel: string | null;
  totalEpisodes: number;
  genre: string;
  managerName: string;
  studioName: string;
  stage: QueueStage;
  stageLabel: string;
  posterUrl: string | null;
  updatedAt: string;
  href: string;
  /** On a project card: every stage one of its episodes is at, so each filter still finds the project. */
  stages?: QueueStage[];
}

export const FILTER_STAGE: Record<Exclude<QueueFilter, 'all'>, QueueStage> = {
  master: 'MASTER_AUDIT',
  revising: 'STUDIO_REVISING',
  approved: 'FINAL_CONFIRMED',
};

const AUDIT_LABEL: Partial<Record<PipelineEpisode['status'], string>> = {
  IN_REVIEW: 'Bản phim chờ duyệt',
  APPROVED: 'Đã duyệt, chờ gắn nhãn AI',
  LABELED: 'Đã gắn nhãn, chờ kiểm tra tuân thủ',
  COMPLIANCE_PASSED: 'Đạt tuân thủ, chờ xác nhận Phim bản cuối',
};

function episodeStage(episode: PipelineEpisode): { stage: QueueStage; label: string } | null {
  if (episode.status === 'CHANGES_REQUESTED') return { stage: 'STUDIO_REVISING', label: 'Hãng phim đang sửa' };
  if (episode.status === 'COMPLIANCE_PASSED' && episode.finalConfirmedAt) return { stage: 'FINAL_CONFIRMED', label: 'Phim bản cuối chờ phát hành' };
  const label = AUDIT_LABEL[episode.status];
  return label ? { stage: 'MASTER_AUDIT', label } : null;
}

/** Episodes are numbered across the film; people count them within their season. */
function episodeLabelOf(project: ProjectPipeline, episode: PipelineEpisode): string {
  const place = `Tập ${episode.seasonEpisodeNumber ?? episode.episodeNumber}`;
  if (project.projectType === 'MULTI_SEASON' && episode.seasonNumber) return `Mùa ${episode.seasonNumber} · ${place}`;
  return `${place} / ${project.episodes.length}`;
}

/** Every item the Content Manager can act on; a project with none still gets one, so each project stays reachable. */
export function toQueueItems(rows: ProjectPipeline[]): QueueItem[] {
  return rows.flatMap((project) => {
    const { episodes } = project;
    const base = {
      projectId: project.id,
      title: project.title,
      totalEpisodes: episodes.length,
      genre: project.genres.map((g) => g.name).join(' / '),
      managerName: project.manager?.fullName ?? '—',
      studioName: project.studio?.name ?? 'Chưa có Hãng phim',
      posterUrl: project.posterUrl,
    };
    const projectHref = `/manager/projects/${project.id}`;
    const items: QueueItem[] = [];
    for (const episode of episodes) {
      const state = episodeStage(episode);
      if (!state) continue;
      items.push({
        ...base,
        id: episode.id,
        episodeId: episode.id,
        episodeNumber: episode.episodeNumber,
        episodeLabel: episodeLabelOf(project, episode),
        stage: state.stage,
        stageLabel: state.label,
        updatedAt: episode.updatedAt,
        href: `/manager?project=${project.id}&episode=${episode.id}`,
      });
    }
    if (items.length === 0) {
      items.push({
        ...base,
        id: `project-${project.id}`,
        episodeId: null,
        episodeNumber: null,
        episodeLabel: null,
        stage: 'PROJECT',
        stageLabel: 'Chưa có việc cần duyệt',
        updatedAt: project.updatedAt,
        href: projectHref,
      });
    }
    return items;
  });
}

/** Most urgent first: a film to review, then one the studio is fixing, then a Final Film waiting for release. */
const PRIORITY: QueueStage[] = ['MASTER_AUDIT', 'STUDIO_REVISING', 'FINAL_CONFIRMED', 'PROJECT'];

/**
 * One card per project for the "Dự án của tôi" grid (owner, 03/12/2026: a film must not show once per episode). The
 * card carries its most urgent stage; several episodes at that stage read as "· N tập" and open the project.
 */
export function toProjectCards(items: QueueItem[]): QueueItem[] {
  const byProject = new Map<string, QueueItem[]>();
  for (const item of items) byProject.set(item.projectId, [...(byProject.get(item.projectId) ?? []), item]);
  return [...byProject.values()].map((group) => {
    const ranked = [...group].sort(
      (a, b) => PRIORITY.indexOf(a.stage) - PRIORITY.indexOf(b.stage) || (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0),
    );
    const [first] = ranked;
    const same = ranked.filter((item) => item.stage === first.stage).length;
    const updatedAt = group.map((item) => item.updatedAt).sort().at(-1) ?? first.updatedAt;
    return {
      ...first,
      id: `project-${first.projectId}`,
      stages: [...new Set(group.map((item) => item.stage))],
      updatedAt,
      ...(same > 1 && {
        episodeId: null,
        episodeNumber: null,
        episodeLabel: null,
        stageLabel: `${first.stageLabel} · ${same} tập`,
        href: `/manager/projects/${first.projectId}`,
      }),
    };
  });
}

/** Whether the item, or one episode of the project card, is at the stage of the filter. */
export const atStage = (item: QueueItem, filter: Exclude<QueueFilter, 'all'>) =>
  (item.stages ?? [item.stage]).includes(FILTER_STAGE[filter]);

export function filterQueue(items: QueueItem[], filter: QueueFilter, search: string): QueueItem[] {
  const query = search.trim().toLowerCase();
  return items.filter(
    (item) =>
      (filter === 'all' || atStage(item, filter)) &&
      (!query || [item.title, item.studioName, item.managerName].some((text) => text.toLowerCase().includes(query))),
  );
}
