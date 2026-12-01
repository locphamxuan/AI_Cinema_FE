'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { productionService } from '@/services/productionService';
import { useAction } from '@/hooks/useAction';
import { DELETABLE_PROJECT, EDITABLE_PROJECT, OPEN_PROJECT, isIn } from '../../lib/capabilities';
import { formatDateTime } from '@/lib/format';
import { TextPromptModal } from '@/components/data/ui';
import { IdeaFilesPanel } from './IdeaFilesPanel';
import { PosterPanel } from './PosterPanel';
import { ReassignManagerModal, EditProjectModal } from './ProjectModals';
import { ProjectNotesPanel } from './ProjectNotesPanel';
import { useProject } from './ProjectContext';

export function OverviewTab() {
  const { project, caps, reload } = useProject();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { busy, run } = useAction({ onStale: reload });
  const canEdit = caps.manage && isIn(project.status, EDITABLE_PROJECT);
  const open = isIn(project.status, OPEN_PROJECT);
  const hasPublished = project.seasons.some((s) => s.episodes.some((e) => e.status === 'PUBLISHED'));
  const canCancel = caps.canCancel && open && !hasPublished;
  // Once an episode is out the project can no longer be cancelled (BR-39): it is stopped, with the reason kept.
  const canStop = caps.canCancel && open && hasPublished;
  // Only the Admin, and only a movie nobody can watch any more: never released, or every episode taken down for good.
  const watchable = project.seasons.some((s) => s.episodes.some((e) => e.status === 'PUBLISHED' || e.revisionStartedAt));
  const canDelete = caps.canDelete && isIn(project.status, DELETABLE_PROJECT) && !watchable;

  const cancel = async (reason: string) => {
    if (await run(() => productionService.cancelProject(project.id, reason), 'Đã huỷ dự án')) {
      setCancelling(false);
      await reload();
    }
  };

  const stop = async (reason: string) => {
    if (await run(() => productionService.stopProject(project.id, reason), 'Đã dừng dự án')) {
      setStopping(false);
      await reload();
    }
  };

  const remove = async () => {
    if (await run(() => productionService.deleteProject(project.id), 'Đã xoá phim khỏi nền tảng')) {
      setDeleting(false);
      router.push('/admin/projects');
    }
  };

  const infoItems: { label: string; value: React.ReactNode }[] = [
    {
      label: 'Thể loại',
      value: project.genres.length > 0 ? (
        <div className="flex flex-wrap gap-1 mt-0.5">
          {project.genres.map((g) => (
            <span key={g.id} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/25">
              {g.name}
            </span>
          ))}
        </div>
      ) : <span className="text-muted-foreground">—</span>,
    },
    {
      label: 'Ngôn ngữ',
      value: project.defaultLanguage,
    },
    {
      label: 'Độ tuổi',
      value: project.ageRating ? (
        <span className="px-2 py-0.5 rounded-md bg-destructive/10 text-destructive font-bold text-xs border border-destructive/25">
          {project.ageRating}
        </span>
      ) : <span className="text-muted-foreground">—</span>,
    },
    {
      label: 'Năm phát hành',
      value: project.releaseYear ?? <span className="text-muted-foreground">—</span>,
    },
    {
      label: 'Studio',
      value: project.studio?.name ?? <span className="text-muted-foreground">—</span>,
    },
    {
      label: 'Tạo lúc',
      value: formatDateTime(project.createdAt),
    },
    {
      label: 'Giao cho Studio',
      value: formatDateTime(project.handedOffAt) ?? <span className="text-muted-foreground">—</span>,
    },
    {
      label: 'Hoàn tất',
      value: formatDateTime(project.completedAt) ?? <span className="text-muted-foreground">—</span>,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* ── Left: main info ── */}
      <div className="lg:col-span-2 space-y-5">
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold text-foreground">Thông tin phim</h2>
            </div>
            {canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                Sửa
              </Button>
            )}
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {infoItems.map(({ label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                  <div className="text-sm text-foreground font-medium">{value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="px-5 pb-5 space-y-4 text-sm">
            <div className="rounded-xl bg-muted/60 border border-border p-4">
              <p className="text-xs font-medium text-muted-foreground mb-2">Ý tưởng & bản yêu cầu kịch bản</p>
              <p className="whitespace-pre-line text-secondary-foreground leading-relaxed">{project.ideaDescription}</p>
            </div>
            {project.synopsis && (
              <div className="rounded-xl bg-muted/60 border border-border p-4">
                <p className="text-xs font-medium text-muted-foreground mb-2">Tóm tắt cho người xem</p>
                <p className="whitespace-pre-line text-secondary-foreground leading-relaxed">{project.synopsis}</p>
              </div>
            )}
          </div>
        </div>

        <IdeaFilesPanel canManage={caps.manage && open} purpose="IDEA" />
        <IdeaFilesPanel canManage={caps.manage && open} purpose="SYNOPSIS" />
        <ProjectNotesPanel />
      </div>

      {/* ── Right: sidebar ── */}
      <div className="space-y-5">
        <PosterPanel canManage={caps.posterUpload && isIn(project.status, EDITABLE_PROJECT)} />

        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
            <h2 className="text-base font-semibold text-foreground">Phân công nhân sự</h2>
          </div>
          <div className="p-5 space-y-3">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/60 border border-border">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold shrink-0">
                {project.manager.fullName.charAt(0)}
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Content Manager phụ trách</p>
                <p className="text-xs font-bold text-foreground">{project.manager.fullName}</p>
              </div>
            </div>

            {caps.oversee && project.status !== 'CANCELLED' && project.status !== 'STOPPED' && (
              <Button size="sm" className="w-full mt-1 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full" onClick={() => setAssigning(true)}>
                Đổi Content Manager
              </Button>
            )}
          </div>
        </div>

        {canCancel && (
          <div className="rounded-2xl border border-destructive/25 bg-destructive/10 overflow-hidden">
            <div className="px-5 py-4">
              <div className="flex items-center gap-2 mb-1.5">
                <p className="text-sm font-bold text-destructive">Huỷ dự án</p>
              </div>
              <p className="text-[11px] text-destructive mb-3">Rút cả các lịch phát hành đang chờ. Không hoàn tác được.</p>
              <Button size="sm" variant="danger" className="w-full" onClick={() => setCancelling(true)}>
                Huỷ dự án
              </Button>
            </div>
          </div>
        )}
        {canStop && (
          <div className="rounded-2xl border border-warning/25 bg-warning/10 overflow-hidden">
            <div className="px-5 py-4">
              <p className="mb-1.5 text-sm font-bold text-warning">Dừng dự án</p>
              <p className="mb-3 text-[11px] text-warning">
                Dự án chuyển sang Đã dừng, lý do được lưu và các lịch phát hành đang chờ bị rút. Tập đã phát hành không bị gỡ tự động.
              </p>
              <Button size="sm" variant="danger" className="w-full" onClick={() => setStopping(true)}>
                Dừng dự án
              </Button>
            </div>
          </div>
        )}
        {canDelete && (
          <div className="rounded-2xl border border-destructive/25 bg-destructive/10 overflow-hidden">
            <div className="px-5 py-4">
              <p className="mb-1.5 text-sm font-bold text-destructive">Xoá vĩnh viễn</p>
              <p className="mb-3 text-[11px] text-destructive">
                Ẩn phim khỏi mọi trang của nền tảng, hoàn Coin cho người còn giữ tập đã mua. Sổ giao dịch, hợp đồng và lịch
                sử vẫn được giữ. Không khôi phục được.
              </p>
              <Button size="sm" variant="danger" className="w-full" onClick={() => setDeleting(true)}>
                Xoá vĩnh viễn
              </Button>
            </div>
          </div>
        )}
      </div>

      {editing && <EditProjectModal onClose={() => setEditing(false)} />}
      {assigning && <ReassignManagerModal current={project.manager} onClose={() => setAssigning(false)} />}
      <TextPromptModal
        open={cancelling}
        title="Huỷ dự án"
        subtitle={project.title}
        label="Lý do huỷ"
        confirmLabel="Huỷ dự án"
        danger
        busy={busy}
        onClose={() => setCancelling(false)}
        onConfirm={cancel}
      />
      <TextPromptModal
        open={stopping}
        title="Dừng dự án"
        subtitle={project.title}
        label="Lý do dừng"
        confirmLabel="Dừng dự án"
        danger
        busy={busy}
        onClose={() => setStopping(false)}
        onConfirm={stop}
      />
      <ConfirmModal
        open={deleting}
        tone="danger"
        title="Xoá vĩnh viễn dự án?"
        description={
          <>
            Phim <strong className="text-foreground">{project.title}</strong> biến mất khỏi bảng điều khiển và khỏi nền
            tảng, không khôi phục được.
          </>
        }
        consequence="Người còn giữ tập đã mua được hoàn Coin; sổ giao dịch, hợp đồng và lịch sử vẫn được giữ."
        confirmLabel="Xoá vĩnh viễn"
        busy={busy}
        onClose={() => setDeleting(false)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
