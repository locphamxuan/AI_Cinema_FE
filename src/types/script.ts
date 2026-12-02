/** "Hoàn tất kịch bản" (AI_Cinema_BE script, 2026-12-01): every episode has its script, the studio gets its contract. */
export interface CompleteScriptInput {
  /** The studio to contract when the project has none yet, or another one. */
  studioId?: string;
  /** Working terms of the template contract; a standard clause otherwise. */
  terms?: string;
}

export interface CompleteScriptResult {
  projectId: string;
  scriptCompletedAt: string;
  studioId: string;
}
