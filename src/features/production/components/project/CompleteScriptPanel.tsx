'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { scriptService } from '@/services/scriptService';
import { studioService } from '@/services/studioService';
import type { ProjectDetail, Studio } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { Panel } from '@/components/data/ui';
import { useProject } from './ProjectContext';
import { StudioLoginWarning, useStudioLogin } from './StudioLoginCheck';

/** Whether an episode has its script: text in the form, or a script file attached to it. */
export function hasScript(project: Pick<ProjectDetail, 'ideaFiles'>, episode: { id: string; script: string | null }): boolean {
  return !!episode.script?.trim() || project.ideaFiles.some((f) => f.purpose === 'SCRIPT' && f.episodeId === episode.id);
}

/** What still blocks "Hoàn tất kịch bản" on the backend (BE script.service): every episode dated and with a script. */
export function completeScriptBlockers(project: Pick<ProjectDetail, 'seasons' | 'ideaFiles'>): string[] {
  const episodes = project.seasons.flatMap((s) => s.episodes);
  if (episodes.length === 0) return ['Dự án chưa có tập nào'];
  const blockers: string[] = [];
  const undated = episodes.filter((e) => !e.deliveryDeadline).map((e) => e.episodeNumber);
  if (undated.length) blockers.push(`tập ${undated.join(', ')} chưa có hạn Hãng phim giao`);
  const unwritten = episodes.filter((e) => !hasScript(project, e)).map((e) => e.episodeNumber);
  if (unwritten.length) blockers.push(`tập ${unwritten.join(', ')} chưa có kịch bản`);
  return blockers;
}

/**
 * Scripts are written per episode (2026-12-01). Once every episode of every season has one, the Content Manager
 * presses "Hoàn tất kịch bản" - picking the studio if the project has none yet, with optional contract terms - and
 * the system sends that studio its template contract. There is no script review.
 */
export function CompleteScriptPanel() {
  const { project, reload } = useProject();
  const studios = useResource('studios:active', () => studioService.list(true));
  const [studioId, setStudioId] = useState('');
  const [terms, setTerms] = useState('');
  const { busy, run } = useAction({ onStale: reload });
  const blockers = completeScriptBlockers(project);
  const targetId = studioId || project.studio?.id || '';
  const target = (studios.data?.find((s) => s.id === targetId) ?? (project.studio?.id === targetId ? project.studio : null)) as Studio | null;
  const login = useStudioLogin(target);
  const studioReady = !!targetId && login.ready !== false;

  const complete = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = studioId && studioId !== project.studio?.id ? studioId : undefined;
    const done = await run(
      () => scriptService.complete(project.id, { studioId: chosen, terms }),
      'Đã hoàn tất kịch bản, hợp đồng mẫu đã gửi cho hãng phim',
    );
    if (done) await reload();
  };

  return (
    <Panel
      title="Hoàn tất kịch bản"
      description="Khi mọi tập của mọi mùa đã có kịch bản, bấm Hoàn tất kịch bản: hệ thống tự gửi hãng phim hợp đồng mẫu in sẵn ngân sách sản xuất."
    >
      <form onSubmit={complete} className="space-y-3 text-xs">
        <FormField label="Hãng phim nhận hợp đồng" required>
          <select value={studioId} onChange={(e) => setStudioId(e.target.value)} required={!project.studio} className={fieldInputClass}>
            <option value="">
              {project.studio ? `Giữ nguyên (${project.studio.name})` : studios.loading && !studios.data ? 'Đang tải…' : 'Chọn hãng phim'}
            </option>
            {studios.data
              ?.filter((s) => s.id !== project.studio?.id)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </FormField>
        <FormField label="Điều khoản hợp đồng (tuỳ chọn)">
          <textarea
            rows={3}
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
            maxLength={5000}
            placeholder="Để trống để dùng điều khoản chuẩn của nền tảng."
            className={fieldTextareaClass}
          />
        </FormField>
        {target && login.ready === false && <StudioLoginWarning studio={target} onCreated={() => void login.reload()} />}
        {blockers.length > 0 && (
          <p role="status" className="text-warning">
            Chưa hoàn tất được: {blockers.join('; ')}.
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" variant="success" disabled={busy || !studioReady || blockers.length > 0}>
            Hoàn tất kịch bản
          </Button>
        </div>
      </form>
    </Panel>
  );
}
