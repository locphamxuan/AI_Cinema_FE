import type { SupportCase } from '@/types/support';
import { ESCALATION } from './supportLabels';

export interface BriefRow {
  label: string;
  lines: string[];
}

/** Headings of the template summary (BE PromptBuilderService.buildEscalationSummary) and how the desk names them. */
const HEADINGS: [string, string][] = [
  ['Vấn đề chính:', 'Vấn đề'],
  ['Thông tin đã xác minh:', 'Đã xác minh'],
  ['Các bước đã thử:', 'Đã thử'],
  ['Kết quả hiện tại:', 'Kết quả'],
  ['Đề xuất cho Nhân viên hỗ trợ:', 'Đề xuất'],
];
/** What the BE stores when the member gave no words of their own. */
const DEFAULT_NOTE = /^Thành viên yêu cầu (được )?nhân viên hỗ trợ\.?$/;

/**
 * The hand-off summary as short rows: one per heading, empty ones ("(không có)") left out, and the result line too when
 * it only repeats the reason. A summary the AI wrote freely becomes one "Tóm tắt" row, a line per bullet.
 */
export function summaryRows(summary: string | null): BriefRow[] {
  const rows: BriefRow[] = [];
  for (const raw of (summary ?? '').split('\n')) {
    const heading = HEADINGS.find(([text]) => raw.trim().startsWith(text));
    if (heading) rows.push({ label: heading[1], lines: [] });
    else if (!rows.length) rows.push({ label: 'Tóm tắt', lines: [] });
    const line = (heading ? raw.trim().slice(heading[0].length) : raw).trim().replace(/^[-*•]\s*/, '');
    if (line && line !== '(không có)' && !DEFAULT_NOTE.test(line)) rows[rows.length - 1].lines.push(line);
  }
  const problem = rows.find((row) => row.label === 'Vấn đề')?.lines.join(' ');
  return rows.filter((row) => row.lines.length > 0 && !(row.label === 'Kết quả' && row.lines.join(' ') === problem));
}

/** Everything Staff reads before answering, once each: why the case came, its summary, what the member was told. */
export function caseBrief(c: SupportCase): BriefRow[] {
  const rows: BriefRow[] = [];
  if (c.escalationReason) {
    const note = c.escalationNote?.trim();
    const extra = note && !DEFAULT_NOTE.test(note) && !c.aiSummary?.includes(note) ? [note] : [];
    rows.push({ label: 'Lý do chuyển', lines: [ESCALATION[c.escalationReason], ...extra] });
  }
  rows.push(...summaryRows(c.aiSummary));
  if (c.resolutionNote) rows.push({ label: 'Ghi chú đã gửi', lines: [c.resolutionNote] });
  if (c.satisfactionRating) {
    rows.push({ label: 'Đánh giá', lines: [`${c.satisfactionRating}/5${c.satisfactionComment ? `: "${c.satisfactionComment}"` : ''}`] });
  }
  return rows;
}
