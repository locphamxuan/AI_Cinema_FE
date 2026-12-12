'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { productionService } from '@/services/productionService';
import type { Episode, Season } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { addDays, formatDay, toDateInput } from '@/lib/format';
import { episodeOrdinal, seasonName } from '@/lib/seasonLabel';
import { structureAction, structureWording } from '@/lib/projectFormat';
import { toEpisodeInput } from '../shared/EpisodeRowsEditor';
import { SeasonDraftEditor, emptySeason, seasonValid, toSeasonInput, type SeasonDraft } from '../shared/SeasonDraftEditor';
import { downloadFile } from '../../lib/download';
import { useProject } from './ProjectContext';
import { EpisodeForm } from './EpisodeForm';

export function AddSeasonModal({ nextSeason, onClose }: { nextSeason: number; onClose: () => void }) {
  const { project, reload } = useProject();
  const [season, setSeason] = useState<SeasonDraft>(emptySeason(nextSeason));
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
        <SeasonDraftEditor season={season} number={nextSeason} onChange={setSeason} />
        <div className="flex justify-end gap-2 border-t border-border pt-4">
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
/** Title and release day of a season. */
export function EditSeasonModal({ season, onClose }: { season: Season; onClose: () => void }) {
  const { project, reload } = useProject();
  const [title, setTitle] = useState(season.title ?? '');
  const [releaseDate, setReleaseDate] = useState(toDateInput(season.releaseStartDate));
  const { busy, run } = useAction({ onStale: reload });
  // Every episode is delivered before the season is released (03/12/2026).
  const latestDeadline = season.episodes.reduce((latest, ep) => {
    const day = toDateInput(ep.deliveryDeadline);
    return day > latest ? day : latest;
  }, '');
  const releaseError = releaseDate && latestDeadline && releaseDate <= latestDeadline
    ? `Phải sau hạn giao muộn nhất (${formatDay(latestDeadline)}).`
    : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await run(
      () =>
        productionService.updateSeason(season.id, {
          title: title.trim() || undefined,
          releaseStartDate: releaseDate || null,
        }),
      'Đã lưu mùa',
    );
    if (done) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title={`Sửa ${seasonName(season.seasonNumber, project.projectType).toLocaleLowerCase('vi')}`} maxWidth="max-w-xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_12rem] items-start gap-3">
          <FormField label="Tên mùa">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} className={fieldInputClass} />
          </FormField>
          <FormField label="Phát hành vào ngày" error={releaseError}>
            <input
              type="date"
              min={latestDeadline ? addDays(latestDeadline, 1) : undefined}
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              aria-invalid={!!releaseError}
              className={fieldInputClass}
            />
          </FormField>
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={busy || !!releaseError}>
            Lưu
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Adds an episode at the end of a season. A feature film or series that has none yet gets its single season with
 * this first episode, so the Content Manager never has to add a season the format does not show (owner, 04/12/2026).
 */
export function AddEpisodeModal({ season, onClose }: { season: Season | null; onClose: () => void }) {
  const { project, reload } = useProject();
  const action = structureAction(project.projectType, project.seasons);
  const [values, setValues] = useState({ title: '', minutes: 20, deadline: '', script: '' });
  // The single season the first episode brings with it gets its release day here, like a new season does.
  const [newReleaseDate, setNewReleaseDate] = useState('');
  const [scriptFile, setScriptFile] = useState<File | null>(null);
  const { busy, run } = useAction({ onStale: reload });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = { ...toEpisodeInput(values), ...(values.script.trim() ? { script: values.script.trim() } : {}) };
    const release = newReleaseDate ? { releaseStartDate: newReleaseDate } : {};
    const created = await run<Episode>(
      async () => {
        if (season) return productionService.addEpisode(season.id, input);
        const res = await productionService.addSeason(project.id, { ...release, episodes: [input] });
        return { ...res, data: res.data?.episodes[0] };
      },
      `Đã thêm ${structureWording(project.projectType).item}`,
    );
    if (!created) return;
    if (scriptFile) {
      const uploaded = await run(
        () => productionService.uploadIdeaFile(project.id, scriptFile, 'SCRIPT', created.id),
        'Đã tải lên tệp kịch bản',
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
    <Modal
      open
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={project.projectType === 'MULTI_SEASON' && season ? `Thêm tập vào mùa ${season.seasonNumber}` : action.label}
    >
      <EpisodeForm
        values={values}
        item={structureWording(project.projectType).item}
        deadlineRequired
        releaseDate={season ? toDateInput(season.releaseStartDate) || undefined : newReleaseDate || undefined}
        onReleaseDateChange={season ? undefined : setNewReleaseDate}
        scriptFile={scriptFile}
        onScriptFileChange={setScriptFile}
        onChange={setValues}
        busy={busy}
        submitLabel={action.label}
        onSubmit={submit}
        onCancel={onClose}
      />
    </Modal>
  );
}

export function EditEpisodeModal({ episode, season, onClose }: { episode: Episode; season: Season; onClose: () => void }) {
  const { project, reload } = useProject();
  const initialDeadline = toDateInput(episode.deliveryDeadline);
  const scriptFiles = project.ideaFiles.filter((file) => file.purpose === 'SCRIPT' && file.episodeId === episode.id);
  const [values, setValues] = useState({
    title: episode.title,
    minutes: Math.round(episode.targetDurationSeconds / 60),
    deadline: initialDeadline,
    script: episode.script ?? '',
  });
  const [scriptFile, setScriptFile] = useState<File | null>(null);
  const { busy, run } = useAction({ onStale: reload });
  const moved = values.deadline !== initialDeadline;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { deliveryDeadline, ...fields } = toEpisodeInput(values);
    const done = await run(
      () =>
        productionService.updateEpisode(episode.id, {
          ...fields,
          ...(values.script !== (episode.script ?? '') ? { script: values.script.trim() || null } : {}),
          ...(moved ? { deliveryDeadline } : {}),
        }),
      `Đã lưu ${structureWording(project.projectType).item}`,
    );
    if (!done) return;
    if (scriptFile) {
      const uploaded = await run(
        () => productionService.uploadIdeaFile(project.id, scriptFile, 'SCRIPT', episode.id),
        'Đã tải lên tệp kịch bản',
      );
      if (!uploaded) return;
    }
    await reload();
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={project.projectType === 'FEATURE_FILM' ? 'Sửa phim' : `Sửa tập ${episodeOrdinal(season, episode.id)}`}
      subtitle="Đổi được thời lượng mục tiêu và hạn giao cho tới khi được duyệt."
    >
      <EpisodeForm
        values={values}
        item={structureWording(project.projectType).item}
        handedOff={!!episode.dueDate}
        deadlineRequired={moved}
        releaseDate={toDateInput(season.releaseStartDate) || undefined}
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
