'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { productionService } from '@/services/productionService';
import type { Episode, Season } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { toDateInput } from '@/lib/format';
import { toEpisodeInput, type ReleaseWindowDraft } from '../shared/EpisodeRowsEditor';
import { SeasonDraftEditor, emptySeason, seasonValid, toSeasonInput, type SeasonDraft } from '../shared/SeasonDraftEditor';
import { downloadFile } from '../../lib/download';
import { useProject } from './ProjectContext';
import { EpisodeForm } from './EpisodeForm';

export function AddSeasonModal({ firstNumber, nextSeason, onClose }: { firstNumber: number; nextSeason: number; onClose: () => void }) {
  const { project, reload } = useProject();
  const [season, setSeason] = useState<SeasonDraft>(emptySeason(nextSeason, firstNumber));
  const { busy, run } = useAction({ onStale: reload });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => productionService.addSeason(project.id, toSeasonInput(season)), 'Đã thêm mùa')) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title={`Thêm mùa ${nextSeason}`} maxWidth="max-w-3xl">
      <form onSubmit={submit} className="space-y-4">
        <SeasonDraftEditor season={season} number={nextSeason} firstNumber={firstNumber} onChange={setSeason} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={busy || !seasonValid(season)}>
            Thêm mùa
          </Button>
        </div>
      </form>
    </Modal>
  );
}
/** Title and release window of a season. */
export function EditSeasonModal({ season, onClose }: { season: Season; onClose: () => void }) {
  const { reload } = useProject();
  const [title, setTitle] = useState(season.title ?? '');
  const [start, setStart] = useState(toDateInput(season.releaseStartDate));
  const [end, setEnd] = useState(toDateInput(season.releaseEndDate));
  const { busy, run } = useAction({ onStale: reload });
  const windowOk = !start || !end || start <= end;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await run(
      () =>
        productionService.updateSeason(season.id, {
          title: title.trim() || undefined,
          releaseStartDate: start || null,
          releaseEndDate: end || null,
        }),
      'Đã lưu mùa',
    );
    if (done) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title={`Sửa mùa ${season.seasonNumber}`} subtitle="Khoảng phát hành phải còn chứa ngày dự kiến phát hành của mọi tập.">
      <form onSubmit={submit} className="space-y-4">
        <FormField label="Tên mùa">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} className={fieldInputClass} />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Phát hành từ ngày" error={windowOk ? null : 'Ngày bắt đầu phải trước ngày kết thúc.'}>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={fieldInputClass} />
          </FormField>
          <FormField label="Đến ngày">
            <input type="date" min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} className={`${fieldInputClass} ${windowOk ? '' : 'border-destructive/50'}`} />
          </FormField>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={busy || !windowOk}>
            Lưu
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const windowOf = (season: Season): ReleaseWindowDraft => ({
  start: toDateInput(season.releaseStartDate),
  end: toDateInput(season.releaseEndDate),
});

export function AddEpisodeModal({ season, onClose }: { season: Season; onClose: () => void }) {
  const { project, reload } = useProject();
  const [values, setValues] = useState({ title: '', minutes: 20, deadline: '', releaseDate: '', script: '' });
  const [scriptFile, setScriptFile] = useState<File | null>(null);
  const { busy, run } = useAction({ onStale: reload });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await run(() =>
      productionService.addEpisode(season.id, {
        ...toEpisodeInput(values),
        ...(values.script.trim() ? { script: values.script.trim() } : {}),
      }),
      'Đã thêm tập',
    );
    if (!created) return;
    if (scriptFile) {
      const uploaded = await run(
        () => productionService.uploadIdeaFile(project.id, scriptFile, 'SCRIPT', created.id),
        'Đã tải tệp kịch bản',
      );
      if (!uploaded) {
        await reload();
        onClose();
        return;
      }
    }
    await reload();
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Thêm tập vào mùa ${season.seasonNumber}`} subtitle="Tập mới nhận số thứ tự cuối cùng của phim; chi phí thêm xin ở tab Chi phí sản xuất.">
      <EpisodeForm
        values={values}
        window={windowOf(season)}
        deadlineRequired
        scriptFile={scriptFile}
        onScriptFileChange={setScriptFile}
        onChange={setValues}
        busy={busy}
        submitLabel="Thêm tập"
        onSubmit={submit}
        onCancel={onClose}
      />
    </Modal>
  );
}

export function EditEpisodeModal({ episode, season, onClose }: { episode: Episode; season: Season; onClose: () => void }) {
  const { project, reload } = useProject();
  const initialDeadline = toDateInput(episode.deliveryDeadline);
  const initialRelease = toDateInput(episode.expectedReleaseDate);
  const scriptFiles = project.ideaFiles.filter((file) => file.purpose === 'SCRIPT' && file.episodeId === episode.id);
  const [values, setValues] = useState({
    title: episode.title,
    minutes: Math.round(episode.targetDurationSeconds / 60),
    deadline: initialDeadline,
    releaseDate: initialRelease,
    script: episode.script ?? '',
  });
  const [scriptFile, setScriptFile] = useState<File | null>(null);
  const { busy, run } = useAction({ onStale: reload });
  const moved = values.deadline !== initialDeadline;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { deliveryDeadline, expectedReleaseDate, ...fields } = toEpisodeInput(values);
    const done = await run(
      () =>
        productionService.updateEpisode(episode.id, {
          ...fields,
          ...(values.script !== (episode.script ?? '') ? { script: values.script.trim() || null } : {}),
          ...(moved ? { deliveryDeadline } : {}),
          ...(values.releaseDate !== initialRelease ? { expectedReleaseDate: expectedReleaseDate ?? null } : {}),
        }),
      'Đã lưu tập',
    );
    if (!done) return;
    if (scriptFile) {
      const uploaded = await run(
        () => productionService.uploadIdeaFile(project.id, scriptFile, 'SCRIPT', episode.id),
        'Đã tải tệp kịch bản',
      );
      if (!uploaded) return;
    }
    await reload();
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Sửa tập ${episode.episodeNumber}`} subtitle="Đổi thời lượng mục tiêu và hạn giao được tới khi tập được duyệt.">
      <EpisodeForm
        values={values}
        window={windowOf(season)}
        handedOff={!!episode.dueDate}
        deadlineRequired={moved}
        scriptFile={scriptFile}
        scriptFiles={scriptFiles}
        onScriptFileChange={setScriptFile}
        onDownloadScriptFile={(file) => void downloadFile(() => productionService.downloadIdeaFile(project.id, file.id), file.fileName)}
        onChange={setValues}
        busy={busy}
        submitLabel="Lưu"
        onSubmit={submit}
        onCancel={onClose}
      />
    </Modal>
  );
}
