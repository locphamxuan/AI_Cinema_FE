'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { productionService } from '@/services/productionService';
import type { AgeRating, Person } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { OPEN_PROJECT, isIn } from '../../lib/capabilities';
import { GenrePicker } from '../shared/GenrePicker';
import { IdeaFilesPanel } from './IdeaFilesPanel';
import { useProject } from './ProjectContext';

/** The Content Manager edits what viewers and the studio read about the film. */
export function EditProjectModal({ onClose }: { onClose: () => void }) {
  const { project, caps, reload } = useProject();
  // Idea and synopsis files are added or removed here while the project is open (owner, 2026-12-01).
  const filesOpen = caps.manage && isIn(project.status, OPEN_PROJECT);
  const [title, setTitle] = useState(project.title);
  const [idea, setIdea] = useState(project.ideaDescription);
  const [synopsis, setSynopsis] = useState(project.synopsis ?? '');
  const [genreIds, setGenreIds] = useState(project.genres.map((g) => g.id));
  const [ageRating, setAgeRating] = useState<AgeRating | ''>(project.ageRating ?? '');
  const [releaseYear, setReleaseYear] = useState(project.releaseYear ? String(project.releaseYear) : '');
  const { busy, run } = useAction({ onStale: reload });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await run(
      () =>
        productionService.updateProject(project.id, {
          title: title.trim(),
          ideaDescription: idea.trim(),
          genreIds,
          ...(synopsis.trim() ? { synopsis: synopsis.trim() } : {}),
          ...(ageRating !== (project.ageRating ?? '') ? { ageRating: ageRating || null } : {}),
          ...(releaseYear ? { releaseYear: Number(releaseYear) } : {}),
        }),
      'Đã lưu thông tin phim',
    );
    if (done) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title="Sửa thông tin phim" maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Tên phim" required>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} required className={fieldInputClass} />
        </FormField>
        <FormField label="Ý tưởng gửi Hãng phim (tối thiểu 20 ký tự)">
          <textarea rows={5} value={idea} onChange={(e) => setIdea(e.target.value)} minLength={20} maxLength={20000} className={fieldTextareaClass} />
        </FormField>
        <FormField label="Tóm tắt cho người xem">
          <textarea rows={3} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} maxLength={5000} className={fieldTextareaClass} />
        </FormField>
        <div>
          <span className="block text-muted-foreground mb-1 text-xs font-medium">Thể loại</span>
          <GenrePicker value={genreIds} onChange={setGenreIds} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Độ tuổi">
            <select value={ageRating} onChange={(e) => setAgeRating(e.target.value as AgeRating | '')} className={fieldInputClass}>
              <option value="">Không giới hạn</option>
              <option value="T18">T18 - từ 18 tuổi</option>
            </select>
          </FormField>
          <FormField label="Năm phát hành">
            <input type="number" min={2000} max={2100} value={releaseYear} onChange={(e) => setReleaseYear(e.target.value)} className={fieldInputClass} />
          </FormField>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={busy || !title.trim() || idea.trim().length < 20 || genreIds.length === 0}>
            Lưu
          </Button>
        </div>
      </form>
      {/* Outside the form: its buttons upload or remove a file at once, they never save the fields above. */}
      <div className="mt-5 space-y-4">
        <IdeaFilesPanel canManage={filesOpen} purpose="IDEA" />
        <IdeaFilesPanel canManage={filesOpen} purpose="SYNOPSIS" />
      </div>
    </Modal>
  );
}

/** Oversight: the Admin hands the project to another active Content Manager, saying why. */
export function ReassignManagerModal({ current, onClose }: { current: Person; onClose: () => void }) {
  const { project, reload } = useProject();
  const managers = useResource('people:managers', () => productionService.listManagers());
  const [managerId, setManagerId] = useState('');
  const [reason, setReason] = useState('');
  const { busy, run } = useAction({ onStale: reload });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await run(
      () => productionService.reassignManager(project.id, managerId, reason.trim()),
      'Đã đổi Quản lý nội dung phụ trách',
    );
    if (done) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title="Đổi Quản lý nội dung" subtitle={`Đang phụ trách: ${current.fullName}`}>
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Quản lý nội dung mới" required>
          <select value={managerId} onChange={(e) => setManagerId(e.target.value)} required className={fieldInputClass}>
            <option value="" disabled>
              {managers.loading ? 'Đang tải…' : 'Chọn Quản lý nội dung'}
            </option>
            {managers.data
              ?.filter((m) => m.id !== current.id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.email})
                </option>
              ))}
          </select>
        </FormField>
        <FormField label="Lý do" required>
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={2000} required className={fieldTextareaClass} />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={!managerId || reason.trim().length < 5 || busy}>Đổi</Button>
        </div>
      </form>
    </Modal>
  );
}
