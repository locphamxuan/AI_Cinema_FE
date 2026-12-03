'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search, LayoutGrid, List } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { cn } from '@/lib/utils';
import { useCan } from '@/hooks/useCan';
import { PERMISSION } from '@/lib/permissions';
import { productionService } from '@/services/productionService';
import { MOVIE_PROJECT_TYPES, MOVIE_PROJECT_TYPE_LABEL, isMovieProjectType, type MovieProjectType, type MovieStatus } from '@/types/production';
import { useResource } from '@/hooks/useResource';
import { baseFromPath, productionPaths, type ProductionBase } from '../../lib/routes';
import { ErrorNote, Loading } from '@/components/data/ui';
import { CreateProjectModal } from './CreateProjectModal';
import { ProjectGrid } from './ProjectGrid';
import { ProjectTable } from './ProjectTable';
import { CreatorAnalyticsSection } from './CreatorAnalyticsSection';
import { DataPagination } from '@/components/data/DataPagination';

const FILTERS: { key: string; label: string; status?: MovieStatus[] }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'plan', label: 'Đang lên kế hoạch', status: ['DRAFT'] },
  { key: 'production', label: 'Đang sản xuất', status: ['IN_PRODUCTION', 'UNDER_REVISION'] },
  { key: 'done', label: 'Hoàn tất', status: ['COMPLETED'] },
  { key: 'stopped', label: 'Đã dừng', status: ['STOPPED'] },
  { key: 'cancelled', label: 'Đã huỷ', status: ['CANCELLED'] },
  { key: 'removed', label: 'Đã gỡ', status: ['REMOVED'] },
];

const VIEWS = [
  { key: 'grid', label: 'Xem dạng thẻ poster', icon: LayoutGrid },
  { key: 'table', label: 'Xem dạng bảng', icon: List },
] as const;

type ViewMode = (typeof VIEWS)[number]['key'];

/** What each role does with its projects, under the page title. */
const INTRO: Record<ProductionBase, string> = {
  '/manager': 'Các dự án bạn phụ trách: tạo dự án, mùa và tập, viết kịch bản, ký hợp đồng với Hãng phim, duyệt phim, gắn nhãn AI, đặt giá và phát hành.',
  '/admin': 'Mọi dự án trên nền tảng, chỉ xem. Quản trị viên có thể đổi Quản lý nội dung phụ trách hoặc huỷ dự án chưa phát hành tập nào.',
};

/** Projects the account may see (own projects of a Reviewer, assigned ones of a Creator, all for the Admin). */
export function ProjectListPage() {
  const base = baseFromPath(usePathname());
  const router = useRouter();
  const can = useCan();
  const [filter, setFilter] = useState('done');
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [projectType, setProjectType] = useState<MovieProjectType | null>(null);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const status = FILTERS.find((f) => f.key === filter)?.status;
  const projects = useResource(`projects:${filter}:${projectType ?? 'all'}:${search}:${page}`, () =>
    productionService.listProjects({ page, search, status, ...(projectType ? { projectType } : {}) }),
  );
  const canCreate = can(PERMISSION.PROJECT_CREATE);
  const totalCount = projects.data?.meta.totalItems ?? 0;

  return (
    <main className="w-full bg-background min-h-[calc(100vh-3.5rem)]">
      <div className="bg-card">
        <div className="px-6 lg:px-8 pt-6 pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <h1 className="font-heading text-2xl font-bold text-foreground tracking-tight">
              Dự án phim
              {totalCount > 0 && <span className="ml-3 text-base font-medium text-muted-foreground tabular-nums">{totalCount}</span>}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">{INTRO[base]}</p>
          </div>
          {canCreate && (
            <Button onClick={() => setCreating(true)} className="shrink-0 rounded-full bg-primary text-primary-foreground hover:bg-primary/90">
              Tạo dự án
            </Button>
          )}
        </div>
      </div>

      <div className="px-6 lg:px-8 py-3 border-y border-border bg-card flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Lọc theo trạng thái"
          className="flex items-center gap-1 min-w-0 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              onClick={() => {
                setFilter(key);
                setPage(1);
              }}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border ${
                filter === key
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Lọc theo loại phim"
            value={projectType ?? ''}
            onChange={(e) => {
              setProjectType(isMovieProjectType(e.target.value) ? e.target.value : null);
              setPage(1);
            }}
            className={cn(fieldInputClass, 'w-40 shrink-0')}
          >
            <option value="">Mọi loại phim</option>
            {MOVIE_PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>{MOVIE_PROJECT_TYPE_LABEL[type]}</option>
            ))}
          </select>
          <form
            role="search"
            className="relative min-w-0 flex-1 2xl:w-64 2xl:flex-none"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchDraft);
              setPage(1);
            }}
          >
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Tìm phim, Hãng phim…"
              aria-label="Tìm dự án"
              className={`${fieldInputClass} pl-9 py-2`}
            />
          </form>

          <div className="flex items-center p-0.5 rounded-xl bg-muted border border-border shrink-0">
            {VIEWS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewMode(key)}
                aria-label={label}
                aria-pressed={viewMode === key}
                title={label}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === key
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-secondary-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-6 lg:px-8 py-6 space-y-6">
        {projects.error && <ErrorNote message={projects.error} onRetry={projects.reload} />}
        {projects.loading && !projects.data && <Loading />}

        {projects.data && (
          <>
            {projects.data.data.length > 0 && (
              <CreatorAnalyticsSection
                projects={projects.data.data}
                roleTitle={base === '/manager' ? 'Quản lý nội dung' : 'Quản trị viên'}
                defaultCollapsed
              />
            )}

            {projects.data.data.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border p-12 text-center bg-card">
                <p className="text-base font-semibold text-foreground">
                  {'Không có dự án nào khớp bộ lọc'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {'Đổi từ khoá hoặc chọn trạng thái khác.'}
                </p>
              </div>
            ) : viewMode === 'grid' ? (
              <ProjectGrid projects={projects.data.data} base={base} />
            ) : (
              <ProjectTable projects={projects.data.data} base={base} />
            )}

            <DataPagination
              page={page}
              totalPages={projects.data.meta.totalPages}
              totalItems={projects.data.meta.totalItems}
              pageSize={projects.data.meta.itemsPerPage}
              unit="dự án"
              onChange={setPage}
              className="pt-6"
            />
          </>
        )}
      </div>

      {creating && (
        <CreateProjectModal onClose={() => setCreating(false)} onCreated={(id) => router.push(productionPaths.project(base, id))} />
      )}
    </main>
  );
}
