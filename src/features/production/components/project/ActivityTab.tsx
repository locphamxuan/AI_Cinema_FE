'use client';

import { useState } from 'react';
import { productionService } from '@/services/productionService';
import type { ProjectEvent } from '@/types/production';
import { useResource } from '@/hooks/useResource';
import { EVENT_LABEL } from '../../lib/labels';
import { formatDateTime } from '@/lib/format';
import { Pager, pageOf } from '@/components/data/Pager';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { useProject } from './ProjectContext';

const PAGE_SIZE = 15;

/** What happened in the project, newest first (audit log, §4.1.6), a page at a time. */
export function ActivityTab() {
  const { project } = useProject();
  const events = useResource(`events:${project.id}:${project.updatedAt}`, () => productionService.listEvents(project.id));
  const [page, setPage] = useState(1);
  const { rows, totalPages } = pageOf(events.data ?? [], page, PAGE_SIZE);

  return (
    <Panel title="Lịch sử dự án">
      {events.error && <ErrorNote message={events.error} onRetry={events.reload} />}
      {events.loading && !events.data && <Loading />}
      {events.data?.length === 0 && <Empty>Chưa có sự kiện nào.</Empty>}
      {rows.length > 0 && (
        <ol className="divide-y divide-border rounded-lg border border-border text-xs">
          <li aria-hidden="true" className="hidden bg-muted/50 px-4 py-2 font-semibold text-muted-foreground sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,14rem)] sm:gap-4">
            <span>Thời gian</span>
            <span>Sự kiện</span>
            <span className="text-center">Người thực hiện</span>
          </li>
          {/* One row per event across the whole width (owner, 03/12/2026): time, what happened and its note, who did it. */}
          {rows.map((ev) => (
            <li key={ev.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,14rem)] sm:items-start sm:gap-4">
              <time dateTime={ev.createdAt} className="tabular-nums text-muted-foreground">
                {formatDateTime(ev.createdAt)}
              </time>
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{EVENT_LABEL[ev.action] ?? 'Cập nhật dự án'}</p>
                {typeof ev.payload?.reason === 'string' && <p className="mt-0.5 break-words text-muted-foreground">{ev.payload.reason}</p>}
                {typeof ev.payload?.comments === 'string' && <p className="mt-0.5 break-words text-muted-foreground">{ev.payload.comments}</p>}
              </div>
              <p className="truncate text-foreground sm:text-center">{actorName(ev)}</p>
            </li>
          ))}
        </ol>
      )}
      <Pager page={Math.min(page, totalPages)} totalPages={totalPages} onChange={setPage} />
    </Panel>
  );
}

/** A user, the outside studio (through its portal link) or the system itself. */
function actorName(ev: ProjectEvent): string {
  if (ev.actor) return ev.actor.fullName;
  if (ev.actorType === 'STUDIO') return typeof ev.payload?.studioName === 'string' ? `Studio ${ev.payload.studioName}` : 'Hãng phim';
  return 'Hệ thống';
}
