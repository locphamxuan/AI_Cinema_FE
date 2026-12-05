'use client';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/lib/format';
import type { AiAnswerLog } from '@/types/support';
import { handsOff } from './aiLabels';

/** One AI answer of the chat history: who asked, the question and the answer, and the articles it used. */
export function AnswerRow({ answer: a, onView, onDraft }: { answer: AiAnswerLog; onView: () => void; onDraft: () => void }) {
  return (
    <li className="grid grid-cols-1 gap-3 py-4 lg:grid-cols-[1fr_14rem]">
      <div className="min-w-0 space-y-2 text-sm">
        <p className="text-xs text-muted-foreground">
          {formatDateTime(a.createdAt)} · {a.conversation.member.fullName}
        </p>
        <p className="font-medium">{a.question ?? 'Không còn câu hỏi gốc'}</p>
        <p className="line-clamp-3 whitespace-pre-line text-muted-foreground">{a.answer}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {handsOff(a.resolution) && <Badge tone="amber">Đã chuyển cho nhân viên</Badge>}
          {a.sources.length > 0 && <span className="text-muted-foreground">Dựa vào bài: {a.sources.map((s) => s.title).join(', ')}</span>}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Button size="sm" variant="secondary" onClick={onView}>
          Xem cả cuộc trò chuyện
        </Button>
        <Button size="sm" variant="ghost" onClick={onDraft}>
          Viết bài kiến thức cho câu này
        </Button>
      </div>
    </li>
  );
}
