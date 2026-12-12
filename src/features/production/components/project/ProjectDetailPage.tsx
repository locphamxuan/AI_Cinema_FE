'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { useCan } from '@/hooks/useCan';
import { seasonLabel } from '@/lib/seasonLabel';
import { revisionScope, structureSummary, structureWording } from '@/lib/projectFormat';
import { productionService } from '@/services/productionService';
import { useResource } from '@/hooks/useResource';
import { isProjectTabVisible, projectCapabilities, type ProjectTabKey } from '../../lib/capabilities';
import { seasonProgress } from '../../lib/seasonProgress';
import { baseFromPath, productionPaths } from '../../lib/routes';
import { ErrorNote, Loading, StatusPill } from '@/components/data/ui';
import { ProjectProvider } from './ProjectContext';
import { OverviewTab } from './OverviewTab';
import { EpisodesTab } from './EpisodesTab';
import { StudioTab } from './StudioTab';
import { CostTab } from './CostTab';
import { ContractTab } from './ContractTab';
import { FinanceTab } from './FinanceTab';
import { ActivityTab } from './ActivityTab';

const TABS: readonly { key: ProjectTabKey; label: string }[] = [
  { key: 'overview', label: 'Tổng quan & Ý tưởng' },
  // Named by the film format at render time (structureWording): "Mùa & tập phim", "Tập phim" or "Phim".
  { key: 'episodes', label: 'Mùa & tập phim' },
  { key: 'studio', label: 'Hãng phim' },
  { key: 'fee', label: 'Chi phí sản xuất' },
  { key: 'contract', label: 'Hợp đồng' },
  { key: 'finance', label: 'Tài chính' },
  { key: 'activity', label: 'Lịch sử' },
];

/** Who and what the project involves, read at a glance under its title. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold text-foreground truncate">{value}</dd>
    </div>
  );
}

/** One movie project, for its Content Manager and the Admin; actions follow permissions, ownership and status. */
export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const base = baseFromPath(pathname);
  const userId = useAppStore((s) => s.user?.id);
  const can = useCan();

  const tabs = TABS.filter((item) => isProjectTabVisible(item.key, can));
  const requested = searchParams.get('tab');
  const [tab, setTab] = useState<ProjectTabKey>(
    tabs.some((t) => t.key === requested) ? (requested as ProjectTabKey) : 'overview',
  );
  const project = useResource(`project:${projectId}`, () => productionService.getProject(projectId));

  const selectTab = (key: ProjectTabKey) => {
    setTab(key);
    router.replace(productionPaths.project(base, projectId, key === 'overview' ? undefined : key), { scroll: false });
  };

  if (project.loading && !project.data) return <Loading label="Đang tải dự án…" />;
  if (!project.data) {
    return (
      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        <ErrorNote message={project.error ?? 'Không tìm thấy dự án.'} onRetry={project.reload} />
        <Link href={productionPaths.list(base)} className="text-xs text-muted-foreground hover:underline">
          ← Về danh sách dự án
        </Link>
      </main>
    );
  }

  const data = project.data;
  const caps = projectCapabilities(data, userId, can);
  const wording = structureWording(data.projectType);
  // 04/12/2026: a signed contract (it opens the hand-off) means the studio agreed to the budget; the cost tab goes.
  const shownTabs = tabs
    .filter((item) => !(item.key === 'fee' && data.handedOffAt))
    .map((item) => (item.key === 'episodes' ? { ...item, label: wording.tab } : item));
  const current = shownTabs.some((item) => item.key === tab) ? tab : 'overview';

  return (
    <ProjectProvider value={{ project: data, caps, base, reload: project.reload }}>
      <main className="w-full bg-background min-h-[calc(100vh-3.5rem)]">
        <div className="bg-card border-b border-border">
          <div className="px-6 lg:px-8 pt-5 pb-5 space-y-4">
            <Link
              href={productionPaths.list(base)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              ← Danh sách dự án
            </Link>

            <div className="flex flex-col gap-4">
              <div className="space-y-2 min-w-0">
                <h1 className="font-heading text-2xl font-semibold text-foreground leading-tight tracking-tight">{data.title}</h1>
              </div>

              {/* Facts strip: who runs it, with which studio, and each season's real progress. */}
              <dl className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)] gap-4 p-4 rounded-xl bg-muted/60 border border-border">
                <Fact label="Quản lý nội dung phụ trách" value={data.manager.fullName} />
                <Fact label="Hãng phim đối tác" value={data.studio?.name ?? 'Chưa chọn'} />
                <div className="min-w-0">
                  <dt className="text-xs text-muted-foreground">
                    Cấu trúc: {structureSummary(data.projectType, data.seasons)}
                  </dt>
                  <dd>
                    {data.seasons.length === 0 ? (
                      <span className="text-sm text-muted-foreground">{wording.empty}</span>
                    ) : (
                      <ul aria-label="Tiến độ từng mùa" className="mt-1 space-y-1">
                        {data.seasons.map((season) => {
                          const progress = seasonProgress(season);
                          return (
                            <li key={season.id} className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="font-semibold text-foreground">{seasonLabel(season.seasonNumber, data.projectType, season.title)}</span>
                              {data.projectType !== 'FEATURE_FILM' && (
                                <span className="text-xs text-muted-foreground">{season.episodes.length} tập</span>
                              )}
                              <StatusPill label={progress.label} tone={progress.tone} />
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Tab navigation */}
            <nav role="tablist" aria-label="Phần của dự án" className="flex gap-2 overflow-x-auto pt-2 -mb-5 border-b border-transparent">
              {shownTabs.map((item) => {
                const active = current === item.key;
                return (
                  <button
                    key={item.key}
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectTab(item.key)}
                    className={`inline-flex items-center px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-ring text-foreground bg-muted'
                        : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Banner: project was stopped early, before or after its contract was signed */}
          {data.status === 'STOPPED' && (
            <div role="status" className="flex items-start gap-2 bg-muted border-t border-border px-6 py-3 text-xs text-muted-foreground">
              <span>
                <b>Dự án đã dừng</b>
                {data.stopReason && `: ${data.stopReason}`}
              </span>
            </div>
          )}

          {/* Banner: episodes under revision (the API always sends the summary, empty when none is) */}
          {data.revision.episodeCount > 0 && (
            <div role="status" className="flex items-start gap-2 bg-warning/10 border-t border-warning/25 px-6 py-3 text-xs text-warning">
              <span>
                <b>{data.projectType === 'FEATURE_FILM' ? 'Đang sửa' : `Đang sửa ${data.revision.episodeCount} tập:`}</b>{' '}
                {revisionScope(data.projectType, data.revision.bySeason)}
              </span>
            </div>
          )}
        </div>

        {/* ── Tab panel ── */}
        <div role="tabpanel" className="px-6 lg:px-8 py-6">
          {current === 'overview' && <OverviewTab />}
          {current === 'episodes' && <EpisodesTab />}
          {current === 'studio' && <StudioTab />}
          {current === 'fee' && <CostTab />}
          {current === 'contract' && <ContractTab />}
          {current === 'finance' && <FinanceTab />}
          {current === 'activity' && <ActivityTab />}
        </div>
      </main>
    </ProjectProvider>
  );
}
