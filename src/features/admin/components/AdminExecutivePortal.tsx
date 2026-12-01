'use client';

import { GreetingCard } from '@/components/data/GreetingCard';
import { useState } from 'react';
import { ErrorNote, Loading } from '@/components/data/ui';
import { useResource } from '@/hooks/useResource';
import { useAppStore } from '@/store/useAppStore';
import { loadAdminPipeline } from '../adminPipeline';
import { AdminOverviewDashboard } from './AdminOverviewDashboard';
import { PortalContractsWaiting, PortalMetrics, PortalReadyFilms } from './AdminPortalSections';

const TAB = 'inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-reel';
const tabClass = (active: boolean) =>
  `${TAB} ${active ? 'bg-card text-foreground shadow-sm ring-1 ring-foreground/10' : 'text-muted-foreground hover:text-foreground'}`;

/**
 * /admin: oversight of MF-1 (2026-11-28) - what the Content Managers have waiting (Final Scripts, contracts, Final
 * Films), read-only with links into the projects - and the platform charts.
 */
export function AdminExecutivePortal() {
  const user = useAppStore((s) => s.user);
  const [tab, setTab] = useState<'projects' | 'charts'>('projects');
  const pipeline = useResource('admin-pipeline', loadAdminPipeline);

  return (
    <div className="min-h-screen w-full bg-background text-foreground p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div role="tablist" aria-label="Khu quản trị" className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-muted p-1 sm:w-fit">
          <button type="button" role="tab" aria-selected={tab === 'projects'} onClick={() => setTab('projects')} className={tabClass(tab === 'projects')}>
            Quản trị dự án
          </button>
          <button type="button" role="tab" aria-selected={tab === 'charts'} onClick={() => setTab('charts')} className={tabClass(tab === 'charts')}>
            Biểu đồ doanh thu & vận hành
          </button>
        </div>

        {tab === 'charts' ? (
          <AdminOverviewDashboard />
        ) : (
          <>
            <GreetingCard
              label="Hồ sơ quản trị viên"
              name={user?.name ?? 'Quản trị viên'}
              summary={
                pipeline.data
                  ? `${pipeline.data.writingScripts.length} dự án đang chuẩn bị kịch bản, ${pipeline.data.contractsToSign.length} hợp đồng chờ Quản lý nội dung ký, ${pipeline.data.readyFilms.length} phim chờ phát hành.`
                  : user?.email
              }
              figures={
                pipeline.data
                  ? [
                      { label: 'Dự án trên nền tảng', value: pipeline.data.totalProjects },
                      { label: 'Đang sản xuất', value: pipeline.data.producingProjects },
                      { label: 'Đã hoàn tất', value: pipeline.data.completedProjects },
                    ]
                  : undefined
              }
            />

            {pipeline.error && <ErrorNote message={pipeline.error} onRetry={pipeline.reload} />}
            {pipeline.loading && !pipeline.data && <Loading />}
            {pipeline.data && (
              <>
                <PortalMetrics data={pipeline.data} />
                <PortalContractsWaiting items={pipeline.data.contractsToSign} />
                <PortalReadyFilms films={pipeline.data.readyFilms} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
