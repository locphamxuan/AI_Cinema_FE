'use client';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { formatDateTime } from '@/lib/format';
import { LABEL_TYPE } from '@/features/production/lib/labels';
import type { LabelType } from '@/types/production';
import type { AiLabelReportEvent } from '@/types/compliance';

const ROLE: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  CONTENT_MANAGER: 'Quản lý nội dung',
  STAFF: 'Nhân viên hỗ trợ',
};

const labelTypeOf = (type: string | null) => (type ? (LABEL_TYPE[type as LabelType] ?? type) : null);

/** One row per labelling event, oldest first, as the regulator reads the trail. */
export function AiLabelEventTable({ events }: { events: AiLabelReportEvent[] }) {
  return (
    <Table className="text-xs">
      <TableHeader>
        <TableRow>
          <TableHead>Thời điểm</TableHead>
          <TableHead>Sự kiện</TableHead>
          <TableHead>Phim / tập</TableHead>
          <TableHead>Nhãn AI</TableHead>
          <TableHead>Người thực hiện</TableHead>
          <TableHead>Chi tiết</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((e) => (
          <TableRow key={e.id}>
            <TableCell className="whitespace-nowrap">{formatDateTime(e.at)}</TableCell>
            <TableCell>{e.actionLabel}</TableCell>
            <TableCell>
              {e.movieTitle ?? '-'}
              {e.episodeNumber !== null && <span className="text-muted-foreground"> · Tập {e.episodeNumber}</span>}
            </TableCell>
            <TableCell className="max-w-64">
              {e.labelText ? (
                <>
                  <div>{e.labelText}</div>
                  <div className="text-muted-foreground">
                    {[labelTypeOf(e.labelType), e.policyVersion && `Chính sách v${e.policyVersion}`].filter(Boolean).join(' · ')}
                  </div>
                </>
              ) : (
                '-'
              )}
            </TableCell>
            <TableCell>
              {e.actorName ?? 'Hệ thống'}
              {e.actorRole && <div className="text-muted-foreground">{ROLE[e.actorRole] ?? e.actorRole}</div>}
            </TableCell>
            <TableCell className="max-w-72 text-muted-foreground">{e.detail ?? '-'}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
