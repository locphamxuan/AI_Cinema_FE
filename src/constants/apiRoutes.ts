/**
 * AI Cinema - API Endpoints Registry
 */

// Same-origin by default so the Next.js rewrite or route handlers proxy to the backend
// and the browser never makes a cross-origin call or fails if port 3001 is offline.
// A relative value ("api") is rooted, or pages like /watch/:id would call /watch/api/...
export function resolveApiBaseUrl(configured: string | undefined): string {
  if (!configured || configured.includes('3001')) return '/api';
  return /^https?:\/\//.test(configured) || configured.startsWith('/') ? configured : `/${configured}`;
}

export const API_BASE_URL = resolveApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);

export const API_ROUTES = {
  // Auth
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    PROFILE: '/auth/me',
    CHANGE_PASSWORD: '/auth/me/password',
  },
  // Movies & Video
  MOVIES: {
    LIST: '/movies',
  },
  GENRES: {
    LIST: '/genres',
  },
  // Accounts & permissions (Admin), member list (Staff)
  ADMIN: {
    USERS: '/users',
    USER_DETAIL: (userId: string) => `/users/${userId}`,
    PERMISSIONS: '/permissions',
    ROLES: '/roles',
    ROLE_PERMISSIONS: (role: string) => `/roles/${role}/permissions`,
  },
  STUDIOS: {
    LIST: '/studios',
    DETAIL: (studioId: string) => `/studios/${studioId}`,
    ACCOUNTS: (studioId: string) => `/studios/${studioId}/accounts`,
  },
  PLATFORM_SETTINGS: '/platform-settings',
  /** AI Cinema's signature image, on the contract tab of the settings: drawn into the contracts a Content Manager signs. */
  PLATFORM_SIGNATURE: '/admin/platform-settings/contract-signature',
  PLATFORM_SIGNATURE_CONTENT: '/admin/platform-settings/contract-signature/content',
  POLICIES: '/policies',
  NOTIFICATIONS: {
    LIST: '/notifications',
    UNREAD_COUNT: '/notifications/unread-count',
    READ_ALL: '/notifications/read-all',
    READ: (id: string) => `/notifications/${id}/read`,
  },
  // MF-1: movie projects ordered from outside studios, steps 1–16
  PRODUCTION: {
    PROJECTS: '/projects',
    PROJECT_PIPELINE: '/projects/pipeline',
    PROJECT: (movieId: string) => `/projects/${movieId}`,
    MANAGER: (movieId: string) => `/projects/${movieId}/manager`,
    STOP: (movieId: string) => `/projects/${movieId}/stop`,
    EVENTS: (movieId: string) => `/projects/${movieId}/events`,
    SCRIPT_COMPLETE: (movieId: string) => `/projects/${movieId}/script/complete`,
    SEASONS: (movieId: string) => `/projects/${movieId}/seasons`,
    SEASON: (seasonId: string) => `/seasons/${seasonId}`,
    SEASON_EPISODES: (seasonId: string) => `/seasons/${seasonId}/episodes`,
    POSTER: (movieId: string) => `/projects/${movieId}/poster`,
    STUDIO_POSTER_CONTENT: (movieId: string) => `/projects/${movieId}/studio-poster/content`,
    EPISODE_THUMBNAIL: (episodeId: string) => `/episodes/${episodeId}/thumbnail`,
    EPISODE: (episodeId: string) => `/episodes/${episodeId}`,
    IDEA_FILES: (movieId: string) => `/projects/${movieId}/idea-files`,
    IDEA_FILE: (movieId: string, fileId: string) => `/projects/${movieId}/idea-files/${fileId}`,
    IDEA_FILE_CONTENT: (movieId: string, fileId: string) => `/projects/${movieId}/idea-files/${fileId}/content`,
    COSTS: (movieId: string) => `/projects/${movieId}/costs`,
    COST_ENTRIES: (movieId: string) => `/projects/${movieId}/costs/entries`,
    STUDIO_CHANGE: (movieId: string) => `/projects/${movieId}/studio-change`,
    HANDOFFS: (movieId: string) => `/projects/${movieId}/handoffs`,
    EPISODE_MEDIA: (episodeId: string) => `/episodes/${episodeId}/media`,
    REVIEW_SHEET: (id: string) => `/media-assets/${id}/review-sheet`,
    REVIEWS: (id: string) => `/media-assets/${id}/reviews`,
    AI_LABELS: (id: string) => `/media-assets/${id}/ai-content-labels`,
    COMPLIANCE: (id: string) => `/media-assets/${id}/compliance-checks`,
    COIN_PRICE: (episodeId: string) => `/episodes/${episodeId}/coin-price`,
    ACCESS_FLAGS: (episodeId: string) => `/episodes/${episodeId}/access-flags`,
    FINAL_CONFIRMATION: (episodeId: string) => `/episodes/${episodeId}/final-confirmation`,
    FINAL_REJECTION: (episodeId: string) => `/episodes/${episodeId}/final-rejection`,
    PUBLICATIONS: (episodeId: string) => `/episodes/${episodeId}/publications`,
    PROJECT_PUBLICATIONS: (projectId: string) => `/projects/${projectId}/publications`,
    UNPUBLISH: (publicationId: string) => `/publications/${publicationId}/unpublish`,
    CONTRACTS: (movieId: string) => `/projects/${movieId}/contracts`,
    CONTRACT_SIGN: (id: string) => `/contracts/${id}/sign`,
    CONTRACT_COUNTER: (id: string) => `/contracts/${id}/counter`,
    CONTRACT_DEFAULT_COMMISSION: '/contracts/default-commission',
    CONTRACT_DOCUMENTS: (id: string) => `/contracts/${id}/documents`,
    CONTRACT_DOCUMENT_CONTENT: (id: string, side: string) => `/contracts/${id}/documents/${side}/content`,
    /** The unsigned contract of a round, generated from the project, both parties and the budget ceiling. */
    CONTRACT_TEMPLATE: (id: string) => `/contracts/${id}/template`,
  },
  // MF-5: the support desk of Staff / Admin and the AI Chatbox console of the Admin
  ADMIN_SUPPORT: {
    CONVERSATIONS: '/admin/support/conversations',
    CONVERSATION: (id: string) => `/admin/support/conversations/${id}`,
    MEMBER_CONTEXT: (id: string) => `/admin/support/conversations/${id}/member-context`,
    CLAIM: (id: string) => `/admin/support/conversations/${id}/claim`,
    RELEASE: (id: string) => `/admin/support/conversations/${id}/release`,
    AI_SUGGESTION: (id: string) => `/admin/support/conversations/${id}/ai-suggestion`,
    MESSAGES: (id: string) => `/admin/support/conversations/${id}/messages`,
    RESOLVE: (id: string) => `/admin/support/conversations/${id}/resolve`,
    ASSIGN: (id: string) => `/admin/support/conversations/${id}/assign`,
    KNOWLEDGE: '/admin/support/knowledge',
    KNOWLEDGE_DETAIL: (id: string) => `/admin/support/knowledge/${id}`,
    KNOWLEDGE_ARCHIVE: (id: string) => `/admin/support/knowledge/${id}/archive`,
    KNOWLEDGE_REINDEX: (id: string) => `/admin/support/knowledge/${id}/reindex`,
    KNOWLEDGE_REINDEX_ALL: '/admin/support/knowledge/reindex-all',
    AI_PREVIEW_CHAT: '/admin/support/ai/preview-chat',
    AI_ANSWERS: '/admin/support/ai/answers',
    AI_ANSWERS_SUMMARY: '/admin/support/ai/answers/summary',
  },
  // MF-5: the Financial Dashboard of the Admin (BR-48 monthly-plan revenue share)
  FINANCE: {
    FILMS: '/admin/finance/films',
    SETTLEMENTS: '/admin/finance/settlements',
    RECALCULATE: (period: string) => `/admin/finance/settlements/${period}/recalculate`,
    FINALIZE: (period: string) => `/admin/finance/settlements/${period}/finalize`,
    PERIOD_STATEMENTS: (period: string) => `/admin/finance/settlements/${period}/statements`,
    ADJUSTMENTS: (period: string) => `/admin/finance/settlements/${period}/adjustments`,
    ADJUSTMENT: (id: string) => `/admin/finance/adjustments/${id}`,
    STATEMENT: (id: string) => `/admin/finance/statements/${id}`,
    STATEMENT_PAYMENTS: (id: string) => `/admin/finance/statements/${id}/payments`,
    RESOLVE_DISPUTE: (id: string) => `/admin/finance/disputes/${id}/resolve`,
    CONTRACT_FEES: '/admin/finance/contract-fees',
    CONTRACT_FEE_PAYMENTS: (contractId: string) => `/admin/finance/contract-fees/${contractId}/payments`,
    /** RS-13: the Content Manager's read-only view of an own project. */
    PROJECT: (projectId: string) => `/projects/${projectId}/finance`,
  },
} as const;

