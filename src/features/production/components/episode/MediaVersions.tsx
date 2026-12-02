'use client';

import type { MediaAsset } from '@/types/production';
import { inVietnamese } from '@/lib/apiMessages';
import { INGEST_STATUS, LABEL_TYPE, SOURCE_METHOD } from '../../lib/labels';
import { formatBytes, formatDateTime, formatDuration } from '@/lib/format';
import { Empty, StatusPill } from '@/components/data/ui';

const JOB_LABEL = { DOWNLOAD: 'Tải về', TRANSCODE: 'Xử lý video', VALIDATE: 'Kiểm tra' } as const;

/** Every version the studio delivered, newest first; picking one opens it in the player and review sheet. */
export function MediaVersions({
  versions,
  selectedId,
  approvedId,
  onSelect,
}: {
  versions: MediaAsset[];
  selectedId: string | null;
  approvedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (versions.length === 0) return <Empty>Hãng phim chưa giao bản nào.</Empty>;

  return (
    <ul className="space-y-2">
      {versions.map((v) => {
        const running = v.ingestJobs.find((j) => j.status === 'RUNNING' || j.status === 'QUEUED');
        const selected = v.id === selectedId;
        return (
          <li key={v.id}>
            <div
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              onClick={() => onSelect(v.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(v.id);
                }
              }}
              className={`rounded-xl border p-3 text-xs space-y-1.5 cursor-pointer transition ${
                selected
                  ? 'border-primary/50 bg-primary/10'
                  : 'border-border hover:border-primary/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">
                  Bản {v.version}
                  {v.id === approvedId && <span className="ml-2 text-success">✓ bản được duyệt</span>}
                </p>
                <StatusPill {...INGEST_STATUS[v.ingestStatus]} />
              </div>
              <p className="text-muted-foreground">
                {SOURCE_METHOD[v.sourceMethod]} · {formatDuration(v.durationSeconds)} · {formatBytes(v.fileSizeBytes)}
                {v.qualities.length > 0 && ` · ${v.qualities.join('/')}`} · Nhãn đề xuất: {LABEL_TYPE[v.proposedLabelType]}
              </p>
              {running && (
                <p className="text-primary">
                  {JOB_LABEL[running.jobType]}
                  {running.progressPercent !== null && ` ${running.progressPercent}%`}…
                </p>
              )}
              {v.failureReason && <p className="text-destructive">{inVietnamese(v.failureReason, 'Xử lý video không thành công. Hãy xử lý lại hoặc nộp bản khác.')}</p>}
              {v.submissionNote && <p className="text-muted-foreground">Ghi chú: {v.submissionNote}</p>}
              <p className="text-muted-foreground">
                Nộp bởi {v.submittedBy.fullName}
                {v.studioHandoff ? ` · Hãng phim ${v.studioHandoff.studio.name}` : ''} · {formatDateTime(v.createdAt)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
