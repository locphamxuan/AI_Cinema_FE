'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { StatCard } from '@/components/data/StatCard';
import { DataPagination } from '@/components/data/DataPagination';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { toast } from '@/components/ui/Toast';
import { useResource } from '@/hooks/useResource';
import { complianceService } from '@/services/complianceService';
import type { AiLabelReportFilter } from '@/types/compliance';
import { AiLabelEventTable } from './AiLabelEventTable';

const PAGE_SIZE = 50;
export const LEGAL_BASIS = 'Điều 44 Luật số 134/2025/QH15 và Điều 18 Nghị định số 142/2026/NĐ-CP';

/** YYYY-MM-DD of a moment, in Vietnam (UTC+7), the day the BE reads the bound as. */
export function vietnamDay(at: Date): string {
  return new Date(at.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

/** The last 30 days, today included. */
export function defaultPeriod(now = new Date()): AiLabelReportFilter {
  return { from: vietnamDay(new Date(now.getTime() - 29 * 86_400_000)), to: vietnamDay(now) };
}

/**
 * The Admin's regulatory AI label report: every labelling, compliance, release and take-down event of a period, and a
 * live check that every episode on the platform right now carries a valid AI label. Exported as CSV for the regulator.
 */
export function AiLabelReportTab() {
  const [period, setPeriod] = useState<AiLabelReportFilter>(() => defaultPeriod());
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const valid = Boolean(period.from && period.to && period.from <= period.to);
  const report = useResource(valid ? `compliance:ai-labels:${period.from}:${period.to}` : null, () =>
    complianceService.aiLabels(period),
  );
  const data = report.data;
  const s = data?.summary;
  const events = data?.events ?? [];

  const change = (key: keyof AiLabelReportFilter) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setPeriod((p) => ({ ...p, [key]: e.target.value }));
    setPage(1);
  };
  const exportCsv = async () => {
    setExporting(true);
    const ok = await complianceService.downloadAiLabels(period);
    setExporting(false);
    if (!ok) toast.error('Không xuất được báo cáo', 'Vui lòng thử lại.');
  };

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Nhật ký gắn nhãn nội dung AI theo {LEGAL_BASIS}. Nhật ký chỉ được ghi thêm, không ai sửa hay xoá được.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <FormField label="Từ ngày">
          <input type="date" value={period.from} max={period.to} onChange={change('from')} className={fieldInputClass} />
        </FormField>
        <FormField label="Đến ngày">
          <input type="date" value={period.to} min={period.from} onChange={change('to')} className={fieldInputClass} />
        </FormField>
        <Button variant="secondary" onClick={exportCsv} disabled={!valid || exporting}>
          <Download className="size-4" aria-hidden="true" />
          {exporting ? 'Đang xuất…' : 'Xuất CSV'}
        </Button>
      </div>
      {!valid && <ErrorNote message="Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." />}
      {report.error && <ErrorNote message={report.error} onRetry={report.reload} />}
      {report.loading && !data && <Loading />}

      {s && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label="Tập đang công khai có nhãn hợp lệ"
            value={`${s.publishedWithValidLabel}/${s.publishedEpisodes}`}
            noteTone={s.publishedWithValidLabel < s.publishedEpisodes ? 'bad' : 'good'}
            note={s.publishedWithValidLabel < s.publishedEpisodes ? 'Có tập cần gắn lại nhãn' : 'Mọi tập đều có nhãn AI hợp lệ'}
          />
          <StatCard label="Lượt gắn / đổi nhãn" value={String(s.labelsApplied)} note={`${s.labelsPublished} lượt công khai, ${s.labelsWithdrawn} lượt gỡ`} />
          <StatCard label="Kiểm tra pháp lý" value={`${s.compliancePassed} đạt`} note={`${s.complianceFailed} không đạt`} noteTone={s.complianceFailed ? 'bad' : 'muted'} />
        </div>
      )}

      {data && data.publishedWithoutValidLabel.length > 0 && (
        <Panel title="Tập đang công khai chưa có nhãn AI hợp lệ" description="Quản lý nội dung của phim cần gắn lại nhãn AI theo chính sách đang hiệu lực.">
          <ul className="space-y-1 text-xs">
            {data.publishedWithoutValidLabel.map((p) => (
              <li key={p.episodeId}>
                {p.movieTitle} · Tập {p.episodeNumber}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {data && (
        <Panel title="Nhật ký nhãn AI" description="Thời điểm theo giờ Việt Nam, cũ nhất ở trên.">
          {events.length === 0 ? (
            <Empty>Không có sự kiện gắn nhãn nào trong khoảng thời gian này.</Empty>
          ) : (
            <>
              <AiLabelEventTable events={events.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} />
              <DataPagination
                page={page}
                totalPages={Math.max(1, Math.ceil(events.length / PAGE_SIZE))}
                totalItems={events.length}
                pageSize={PAGE_SIZE}
                unit="sự kiện"
                onChange={setPage}
              />
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
