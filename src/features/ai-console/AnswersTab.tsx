'use client';

import { useEffect, useState } from 'react';
import { MetaPager } from '@/components/data/MetaPager';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { fieldInputClass } from '@/components/ui/FormField';
import { useResource } from '@/hooks/useResource';
import { formatNumber } from '@/lib/format';
import { aiConsoleService } from '@/services/aiConsoleService';
import type { AiAnswerLog } from '@/types/support';
import type { ArticleDraft } from './KnowledgeEditorModal';
import { AnswerRow } from './AnswerRow';
import { ConversationModal } from './ConversationModal';

/** An answer becomes the start of an article: the question as title. */
function draftFrom(answer: AiAnswerLog): ArticleDraft {
  const question = answer.question?.trim() || 'Câu hỏi của thành viên';
  return { title: question.slice(0, 200), contentMarkdown: `## ${question}\n\n` };
}

/** Chat history: every answer the AI gave a member, next to its question, with a short tally (no rating since 04/12/2026). */
export function AnswersTab({ onDraftArticle }: { onDraftArticle: (draft: ArticleDraft) => void }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<string | null>(null);
  const summary = useResource('support:ai:summary', aiConsoleService.answerSummary);
  const answers = useResource(`support:ai:answers:${search}:${page}`, () => aiConsoleService.listAnswers(page, 20, search));

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(text.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [text]);

  const s = summary.data;
  return (
    <Panel
      title="Lịch sử trò chuyện"
      actions={
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tìm trong câu hỏi, câu trả lời"
          aria-label="Tìm câu trả lời"
          className={`${fieldInputClass} w-64 py-1.5 text-xs`}
        />
      }
    >
      {s && (
        <p className="mb-4 text-sm text-muted-foreground">
          {formatNumber(s.totalAnswers)} câu trả lời · {formatNumber(s.handedOffToStaff)} chuyển cho nhân viên
        </p>
      )}

      {answers.error && <ErrorNote message={answers.error} onRetry={answers.reload} />}
      {answers.loading && !answers.data && <Loading />}
      {answers.data?.data.length === 0 && <Empty>{search ? 'Không có câu trả lời nào khớp tìm kiếm này.' : 'AI chưa trả lời thành viên nào.'}</Empty>}
      <ul className="divide-y divide-border">
        {answers.data?.data.map((a) => (
          <AnswerRow key={a.id} answer={a} onView={() => setViewing(a.conversationId)} onDraft={() => onDraftArticle(draftFrom(a))} />
        ))}
      </ul>
      {answers.data && <MetaPager meta={answers.data.meta} onPage={setPage} />}

      {viewing && <ConversationModal conversationId={viewing} onClose={() => setViewing(null)} />}
    </Panel>
  );
}
