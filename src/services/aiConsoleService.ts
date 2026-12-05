/** MF-5 AI Chatbox console of the Admin: knowledge base, AI health, Playground and the answer log. */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import type { Page } from '@/types/production';
import type {
  AiAnswerLog,
  AiAnswerSummary,
  KnowledgeArticle,
  KnowledgeArticleDetail,
  KnowledgeFilters,
  KnowledgeInput,
  PlaygroundAnswer,
  PlaygroundTurn,
  SupportAiHealth,
} from '@/types/support';

const S = API_ROUTES.ADMIN_SUPPORT;

export function knowledgeQuery(page: number, limit: number, f: KnowledgeFilters = {}): string {
  const params = new URLSearchParams({ page: String(page), limit: String(limit), sortBy: 'updatedAt:DESC' });
  if (f.search?.trim()) params.set('search', f.search.trim());
  if (f.status) params.set('filter.status', `$eq:${f.status}`);
  if (f.category) params.set('filter.category', `$eq:${f.category}`);
  if (f.failedOnly) params.set('filter.indexStatus', '$eq:FAILED');
  return params.toString();
}

export function answersQuery(page: number, limit: number, search?: string): string {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search?.trim()) params.set('search', search.trim());
  return params.toString();
}

export const aiConsoleService = {
  health: () => apiClient.get<SupportAiHealth>(S.AI_HEALTH),

  listKnowledge: (page: number, limit: number, filters?: KnowledgeFilters) =>
    apiClient.get<Page<KnowledgeArticle>>(`${S.KNOWLEDGE}?${knowledgeQuery(page, limit, filters)}`),
  getKnowledge: (id: string) => apiClient.get<KnowledgeArticleDetail>(S.KNOWLEDGE_DETAIL(id)),
  createKnowledge: (input: KnowledgeInput) => apiClient.post<KnowledgeArticleDetail>(S.KNOWLEDGE, input),
  updateKnowledge: (id: string, input: Partial<KnowledgeInput>) => apiClient.patch<KnowledgeArticleDetail>(S.KNOWLEDGE_DETAIL(id), input),
  /** Removes the article and every chunk and vector: the AI stops citing it. Cannot be undone. */
  deleteKnowledge: (id: string) => apiClient.delete<{ id: string; deleted: true }>(S.KNOWLEDGE_DETAIL(id)),
  /** Hides the article (ARCHIVED) and drops its vectors; it can be edited and published again. */
  archiveKnowledge: (id: string) => apiClient.post<KnowledgeArticleDetail>(S.KNOWLEDGE_ARCHIVE(id), {}),
  /** Queues every published article for re-embedding; answers how many were queued. */
  reindexAllKnowledge: () => apiClient.post<{ total: number; queued: number }>(S.KNOWLEDGE_REINDEX_ALL, {}),
  reindexKnowledge: (id: string) => apiClient.post<KnowledgeArticle>(S.KNOWLEDGE_REINDEX(id), {}),

  /** Ask the AI as a member would; nothing is stored or sent. `history` is oldest first, at most 10 turns. */
  previewChat: (question: string, history: PlaygroundTurn[]) =>
    apiClient.post<PlaygroundAnswer>(
      S.AI_PREVIEW_CHAT,
      { question: question.trim(), audience: 'MEMBER', ...(history.length ? { history: history.slice(-10) } : {}) },
      { timeoutMs: 60_000 },
    ),

  answerSummary: () => apiClient.get<AiAnswerSummary>(S.AI_ANSWERS_SUMMARY),
  listAnswers: (page: number, limit: number, search?: string) =>
    apiClient.get<Page<AiAnswerLog>>(`${S.AI_ANSWERS}?${answersQuery(page, limit, search)}`),
};
