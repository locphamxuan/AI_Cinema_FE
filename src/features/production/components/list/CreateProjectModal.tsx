'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { productionService } from '@/services/productionService';
import { studioService } from '@/services/studioService';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatVnd } from '@/lib/format';
import { MAX_CONTRACT_VND } from '@/services/contractService';
import { parseVnd } from '@/lib/vnd';
import { toast } from '@/components/ui/Toast';
import type { IdeaFilePurpose } from '@/types/production';
import {
  isMovieProjectType,
  MOVIE_PROJECT_TYPES,
  MOVIE_PROJECT_TYPE_LABEL,
  type MovieProjectType,
} from '@/types/production-enums';
import { AttachmentPicker } from '../shared/AttachmentPicker';
import { GenrePicker } from '../shared/GenrePicker';
import { emptyProjectInfo, ProjectInfoFields, releaseYearValid, type ProjectInfoDraft } from '../shared/ProjectInfoFields';

const MIN_IDEA_LENGTH = 20;

/** The studio of the project, optional at creation: it can also be picked when the Final Script is approved. */
function StudioField({ value, onChange }: { value: string; onChange: (studioId: string) => void }) {
  const studios = useResource('studios:active', () => studioService.list(true));
  return (
    <FormField label="Hãng phim (tuỳ chọn)">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldInputClass}>
        <option value="">{studios.loading && !studios.data ? 'Đang tải…' : 'Chọn sau, khi hoàn tất kịch bản'}</option>
        {studios.data?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </FormField>
  );
}

/**
 * MF-1 step 1 (2026-11-28): a Content Manager opens a project with its idea and genres (optionally the studio) and
 * owns it from then on; seasons and episodes come afterwards.
 */
export function CreateProjectModal({ onClose, onCreated }: { onClose: () => void; onCreated: (movieId: string) => void }) {
  const [title, setTitle] = useState('');
  const [projectType, setProjectType] = useState<MovieProjectType | null>(null);
  const [idea, setIdea] = useState('');
  const [genreIds, setGenreIds] = useState<string[]>([]);
  const [info, setInfo] = useState<ProjectInfoDraft>(emptyProjectInfo);
  const [studioId, setStudioId] = useState('');
  const [budget, setBudget] = useState('');
  const [ideaFiles, setIdeaFiles] = useState<File[]>([]);
  const [synopsisFiles, setSynopsisFiles] = useState<File[]>([]);
  const budgetVnd = parseVnd(budget);
  const { busy, run } = useAction();

  const validationIssues = [
    !title.trim() ? 'nhập tên phim' : null,
    !projectType ? 'chọn loại phim' : null,
    idea.trim().length < MIN_IDEA_LENGTH ? `mô tả ý tưởng có ít nhất ${MIN_IDEA_LENGTH} ký tự` : null,
    genreIds.length === 0 ? 'chọn ít nhất một thể loại' : null,
    !(budgetVnd >= 1000 && budgetVnd <= MAX_CONTRACT_VND) ? `nhập ngân sách sản xuất (bội số 1.000 ₫, tối đa ${formatVnd(MAX_CONTRACT_VND)})` : null,
    !releaseYearValid(info.releaseYear) ? 'năm phát hành từ 2000 đến 2100' : null,
  ].filter((issue): issue is string => issue !== null);
  const valid = validationIssues.length === 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || !projectType) return;
    const created = await run(
      () =>
        productionService.createProject({
          title: title.trim(),
          projectType,
          ideaDescription: idea.trim(),
          genreIds,
          budgetVnd,
          ...(studioId ? { studioId } : {}),
          ...(info.synopsis.trim() ? { synopsis: info.synopsis.trim() } : {}),
          ...(info.ageRating ? { ageRating: info.ageRating } : {}),
          ...(info.releaseYear ? { releaseYear: Number(info.releaseYear) } : {}),
        }),
      'Đã tạo dự án',
    );
    if (!created) return;
    // The files go up once the project exists; one that fails is named, the project stays created.
    const uploads: [File, IdeaFilePurpose][] = [
      ...ideaFiles.map((file): [File, IdeaFilePurpose] => [file, 'IDEA']),
      ...synopsisFiles.map((file): [File, IdeaFilePurpose] => [file, 'SYNOPSIS']),
    ];
    const failed: string[] = [];
    for (const [file, purpose] of uploads) {
      const res = await productionService.uploadIdeaFile(created.id, file, purpose);
      if (!res.success) failed.push(file.name);
    }
    if (failed.length) toast.error('Chưa tải lên được tệp', `${failed.join(', ')}. Tải lại trong "Sửa thông tin phim".`);
    onCreated(created.id);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Tạo dự án phim"
      subtitle="Ý tưởng, thể loại, ngân sách và Hãng phim (tuỳ chọn); bạn phụ trách dự án và tạo mùa, tập sau"
      maxWidth="max-w-3xl"
    >
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Tên phim" required>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} required className={fieldInputClass} />
        </FormField>
        <FormField label="Loại phim" required>
          <select
            value={projectType ?? ''}
            onChange={(e) => setProjectType(isMovieProjectType(e.target.value) ? e.target.value : null)}
            className={fieldInputClass}
            required
          >
            <option value="">Chọn loại phim</option>
            {MOVIE_PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>{MOVIE_PROJECT_TYPE_LABEL[type]}</option>
            ))}
          </select>
        </FormField>
        <FormField label={`Ý tưởng phim (tối thiểu ${MIN_IDEA_LENGTH} ký tự)`} required>
          <textarea rows={5} value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={20000} required className={fieldTextareaClass} />
        </FormField>
        <AttachmentPicker label="Tải lên tệp ý tưởng gửi Hãng phim" files={ideaFiles} onChange={setIdeaFiles} />
        <div>
          <span className="block text-muted-foreground mb-1 text-xs font-medium">Thể loại (1–5)</span>
          <GenrePicker value={genreIds} onChange={setGenreIds} />
        </div>
        <StudioField value={studioId} onChange={setStudioId} />
        <FormField
          label="Ngân sách sản xuất (₫)"
          hint={budgetVnd >= 1000 ? `= ${formatVnd(budgetVnd)}, là giá trị hợp đồng gửi Hãng phim; Hãng phim được đề xuất giá khác.` : 'Là giá trị hợp đồng hệ thống gửi Hãng phim khi hoàn tất kịch bản; Hãng phim được đề xuất giá khác.'}
          error={budget && !(budgetVnd >= 1000 && budgetVnd <= MAX_CONTRACT_VND) ? `Số tiền là bội số 1.000 ₫, tối đa ${formatVnd(MAX_CONTRACT_VND)}.` : null}
          required
        >
          <input
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            inputMode="numeric"
            placeholder="Ví dụ: 200.000.000"
            required
            className={fieldInputClass}
          />
        </FormField>
        <ProjectInfoFields value={info} onChange={setInfo} />
        <AttachmentPicker label="Tải lên tệp tóm tắt cho người xem" files={synopsisFiles} onChange={setSynopsisFiles} />
        <p className="text-[11px] text-muted-foreground">
          Bạn phụ trách dự án từ đầu đến cuối: viết kịch bản, lên mùa, tập và hạn giao rồi hoàn tất kịch bản.
        </p>

        <div className="space-y-2 pt-2">
          {validationIssues.length > 0 && (
            <p role="status" className="text-xs text-warning">
              Cần hoàn tất: {validationIssues.join('; ')}.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Huỷ
            </Button>
            <Button type="submit" disabled={!valid || busy}>
              Tạo dự án
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
