'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { useAction } from '@/hooks/useAction';
import { formatMisfit } from '@/lib/projectFormat';
import { productionService } from '@/services/productionService';
import { MOVIE_PROJECT_TYPES, MOVIE_PROJECT_TYPE_LABEL, isMovieProjectType, type MovieProjectType } from '@/types/production-enums';
import { useProject } from './ProjectContext';

/**
 * A Content Manager changes the film format chosen at creation while the structure is still being planned
 * (owner, 04/12/2026). A format the planned seasons and episodes do not fit is offered with the reason, not hidden.
 */
export function ProjectFormatModal({ onClose }: { onClose: () => void }) {
  const { project, reload } = useProject();
  const [projectType, setProjectType] = useState<MovieProjectType | ''>(project.projectType ?? '');
  const { busy, run } = useAction({ onStale: reload });
  const misfit = projectType ? formatMisfit(projectType, project.seasons) : null;
  const unchanged = !projectType || projectType === project.projectType;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectType || misfit) return;
    if (await run(() => productionService.updateProject(project.id, { projectType }), 'Đã đổi cấu trúc dự án')) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Sửa cấu trúc dự án"
      subtitle="Đổi được tới khi hoàn tất kịch bản; mùa và tập đã lập phải khớp loại phim mới."
      maxWidth="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Loại phim" error={misfit}>
          <select
            value={projectType}
            onChange={(e) => setProjectType(isMovieProjectType(e.target.value) ? e.target.value : '')}
            aria-invalid={!!misfit}
            className={fieldInputClass}
          >
            {!project.projectType && <option value="">Chọn loại phim</option>}
            {MOVIE_PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {MOVIE_PROJECT_TYPE_LABEL[type]}
              </option>
            ))}
          </select>
        </FormField>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={busy || unchanged || !!misfit}>
            Lưu
          </Button>
        </div>
      </form>
    </Modal>
  );
}
