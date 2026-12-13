import { useState } from 'react';
import { formatDateTime } from '@/lib/format';
import type { SupportCase } from '@/types/support';
import { autoCloseAt, awaitsStaffReply, CLOSE_REASON, formatSpan } from '../caseTiming';

/**
 * Where the case stands and who it waits on, in plain words: the milestones it passed (with times), then one
 * line for what happens next — so a Staff member never has to guess whether a case is open, waiting on them,
 * or waiting on the member.
 */
export function CaseMilestones({ c }: { c: SupportCase }) {
  // Read once per opened case: the spans are minutes, not seconds.
  const [now] = useState(() => Date.now());
  const steps: [string, string | null][] = [
    ['Gửi yêu cầu', c.createdAt],
    ['Chuyển nhân viên', c.escalatedAt],
    ['Nhận yêu cầu', c.claimedAt],
    ['Trả lời đầu tiên', c.firstStaffReplyAt ?? null],
    ['Báo đã giải quyết', c.resolvedAt],
    ['Kết thúc', c.closedAt],
  ];
  return (
    <div className="space-y-2">
      <ol aria-label="Các mốc xử lý" className="grid grid-cols-3 gap-x-3 gap-y-1.5 text-[11px] sm:grid-cols-6">
        {steps.map(([label, at]) => (
          <li key={label} className={at ? 'text-foreground' : 'text-muted-foreground/60'}>
            <span className={`mb-1 block h-1 rounded-full ${at ? 'bg-primary' : 'bg-muted'}`} aria-hidden="true" />
            <span className="block font-medium">{label}</span>
            <span className="block tabular-nums">{at ? formatDateTime(at) : 'Chưa có'}</span>
          </li>
        ))}
      </ol>
      <NextStep c={c} now={now} />
    </div>
  );
}

/** Who the case waits on, in a few bold words, then what happens next. */
function NextStep({ c, now }: { c: SupportCase; now: number }) {
  const line = (tone: string, title: string, detail: string) => (
    <div className={`rounded-lg border-l-4 px-3 py-2 text-xs ${tone}`}>
      <p className="font-semibold text-foreground">{title}</p>
      <p className="mt-0.5 leading-relaxed text-muted-foreground">{detail}</p>
    </div>
  );
  const calm = 'border-border bg-muted/50';
  const waiting = 'border-warning bg-warning/10';
  switch (c.status) {
    case 'AI_HANDLING':
      return line(calm, `Trợ lý AI đang trả lời (${c.aiTurns} lượt)`, 'Yêu cầu chỉ vào hàng chờ khi AI hoặc thành viên cần nhân viên.');
    case 'WAITING_FOR_STAFF':
      return line(
        waiting,
        `Chưa ai nhận · đã chờ ${formatSpan(now - new Date(c.escalatedAt ?? c.createdAt).getTime())}`,
        'Bấm "Nhận yêu cầu" để trả lời.',
      );
    case 'STAFF_HANDLING':
      return awaitsStaffReply(c)
        ? line(waiting, 'Thành viên đang chờ trả lời', `Nhắn lúc ${formatDateTime(c.lastMemberMessageAt)}.`)
        : line(calm, 'Đã trả lời tin mới nhất', 'Xong việc thì bấm "Đã giải quyết xong" để thành viên xác nhận.');
    case 'RESOLVED': {
      const at = autoCloseAt(c);
      return line(
        'border-success bg-success/10',
        'Đang chờ thành viên xác nhận',
        `Tự đóng${at ? ` lúc ${formatDateTime(at.toISOString())}` : ''} nếu thành viên không phản hồi.`,
      );
    }
    case 'CLOSED':
      return line(calm, 'Đã kết thúc', `${c.closeReason ? CLOSE_REASON[c.closeReason] : 'Không rõ lý do'}. Không gửi thêm tin được.`);
  }
}
