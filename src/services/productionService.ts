/**
 * MF-1 API: movie projects, media delivery, review, labels, compliance and publishing.
 * Every call answers with ApiResponse; the backend checks permissions and project ownership.
 */
import { apiClient, type ApiResponse } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import { queryString } from '@/lib/query';
import type {
  ComplianceInput,
  CreateProjectInput,
  Episode,
  CostLedger,
  Genre,
  GenreStatus,
  MediaAsset,
  MovieStatus,
  NewEpisodeInput,
  NewSeasonInput,
  UpdateEpisodeInput,
  UpdateSeasonInput,
  Page,
  PlatformSettings,
  Person,
  ProjectDetail,
  ProjectEvent,
  ProjectSummary,
  Publication,
  ReviewDecision,
  ReviewSheet,
  UnpublishMode,
  UnpublishReason,
  UpdateProjectInput,
  LabelType,
  LabelLocation,
  IdeaFile,
  IdeaFilePurpose,
  MovieProjectType,
} from '@/types/production';

const R = API_ROUTES.PRODUCTION;

/** Active accounts of one role, read from the user list. */
async function listActive(role: 'CONTENT_MANAGER', search?: string): Promise<ApiResponse<Person[]>> {
  const params = new URLSearchParams({ limit: '50', 'filter.role': `$eq:${role}`, 'filter.isActive': '$eq:true' });
  if (search?.trim()) params.set('search', search.trim());
  const res = await apiClient.get<Page<Person>>(`${API_ROUTES.ADMIN.USERS}?${params.toString()}`);
  return { ...res, data: res.success ? res.data.data : [] };
}

export interface ProjectQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: MovieStatus[];
  /** One movie format (feature film, series, multi-season); none lists every format. */
  projectType?: MovieProjectType;
}

export function projectsUrl({ page = 1, limit = 12, search, status, projectType }: ProjectQuery = {}, path: string = R.PROJECTS): string {
  const params = new URLSearchParams({ page: String(page), limit: String(limit), sortBy: 'updatedAt:DESC' });
  if (search?.trim()) params.set('search', search.trim());
  if (status?.length) params.set('filter.status', status.length === 1 ? `$eq:${status[0]}` : `$in:${status.join(',')}`);
  if (projectType) params.set('filter.projectType', `$eq:${projectType}`);
  return `${path}?${params.toString()}`;
}

export const productionService = {
  // ---- Projects (MF-1 step 1: a Content Manager creates and owns them; the Admin oversees) ----
  listProjects: (query?: ProjectQuery) => apiClient.get<Page<ProjectSummary>>(projectsUrl(query)),
  getProject: (movieId: string) => apiClient.get<ProjectDetail>(R.PROJECT(movieId)),
  createProject: (input: CreateProjectInput) => apiClient.post<ProjectDetail>(R.PROJECTS, input),
  updateProject: (movieId: string, input: UpdateProjectInput) => apiClient.patch<ProjectDetail>(R.PROJECT(movieId), input),
  /** Oversight (2026-11-28): the Admin hands the project to another Content Manager, with a reason. */
  reassignManager: (movieId: string, managerId: string, reason: string) =>
    apiClient.post<null>(R.MANAGER(movieId), { managerId, reason }),
  stopProject: (movieId: string, reason: string) => apiClient.post<null>(R.STOP(movieId), { reason }),
  /** Admin (sensitive): permanently delete the project and its catalog movie; the API refuses a published or financially-entangled one. */
  deleteProject: (movieId: string) => apiClient.delete<null>(R.PROJECT(movieId)),
  listEvents: (movieId: string) => apiClient.get<ProjectEvent[]>(R.EVENTS(movieId)),

  /** Answers the new season with its episodes. */
  addSeason: (movieId: string, input: NewSeasonInput) =>
    apiClient.post<{ id: string; episodes: Episode[] }>(R.SEASONS(movieId), input),
  addEpisode: (seasonId: string, input: NewEpisodeInput) => apiClient.post<Episode>(R.SEASON_EPISODES(seasonId), input),
  updateSeason: (seasonId: string, input: UpdateSeasonInput) => apiClient.patch<unknown>(R.SEASON(seasonId), input),
  updateEpisode: (episodeId: string, input: UpdateEpisodeInput) => apiClient.patch<Episode>(R.EPISODE(episodeId), input),
  /** Only while the structure is planned (before the script is completed); later episodes move up one number. */
  deleteEpisode: (episodeId: string) => apiClient.delete<null>(R.EPISODE(episodeId)),
  uploadPoster(movieId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<{ posterUrl: string }>(R.POSTER(movieId), form);
  },
  uploadThumbnail(episodeId: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return apiClient.postForm<{ thumbnailUrl: string }>(R.EPISODE_THUMBNAIL(episodeId), form);
  },

  /** IDEA travels with the studio brief; SYNOPSIS backs the summary for viewers; SCRIPT is one episode's script. */
  uploadIdeaFile(movieId: string, file: File, purpose: IdeaFilePurpose = 'IDEA', episodeId?: string) {
    const form = new FormData();
    form.append('file', file);
    const episode = episodeId ? `&episodeId=${episodeId}` : '';
    return apiClient.postForm<IdeaFile>(`${R.IDEA_FILES(movieId)}?purpose=${purpose}${episode}`, form);
  },
  deleteIdeaFile: (movieId: string, fileId: string) => apiClient.delete<null>(R.IDEA_FILE(movieId, fileId)),
  downloadIdeaFile: (movieId: string, fileId: string) => apiClient.getBlob(R.IDEA_FILE_CONTENT(movieId, fileId)),
  /** The poster image the studio sent: the Reviewer in charge or the Admin downloads it, then sets the poster. */
  downloadStudioPoster: (movieId: string) => apiClient.getBlob(R.STUDIO_POSTER_CONTENT(movieId)),

  // ---- Production cost (VND, BR-45/46) ----
  getCosts: (movieId: string) => apiClient.get<CostLedger>(R.COSTS(movieId)),
  /** Admin: BUDGET once, then CORRECTION with a reason; ADDITIONAL only comes from an approved cost request. */
  addCostEntry: (movieId: string, entry: { entryType: 'BUDGET' | 'CORRECTION'; amountVnd: number; reason?: string }) =>
    apiClient.post<CostLedger>(R.COST_ENTRIES(movieId), entry),

  // ---- Media the studio delivered on Studio Web (steps 5–7, read-only here) ----
  listMedia: (episodeId: string) => apiClient.get<MediaAsset[]>(R.EPISODE_MEDIA(episodeId)),

  // ---- Notes between the Creator holding an episode and the lead (BR-67) ----

  // ---- Review, AI label, compliance (steps 8–11) ----
  getReviewSheet: (mediaAssetId: string) => apiClient.get<ReviewSheet>(R.REVIEW_SHEET(mediaAssetId)),
  review: (mediaAssetId: string, decision: ReviewDecision, comments?: string) =>
    apiClient.post<ReviewSheet>(R.REVIEWS(mediaAssetId), { decision, ...(comments?.trim() ? { comments: comments.trim() } : {}) }),
  applyLabel: (mediaAssetId: string, label: { labelType: LabelType; labelText: string; displayLocation?: LabelLocation }) =>
    apiClient.post<ReviewSheet>(R.AI_LABELS(mediaAssetId), label),
  runCompliance: (mediaAssetId: string, input: ComplianceInput) => apiClient.post<ReviewSheet>(R.COMPLIANCE(mediaAssetId), input),

  // ---- Final Film (MF-1 §5–6): the Reviewer confirms, the Admin publishes or sends it back ----
  confirmFinalFilm: (episodeId: string) => apiClient.post<Episode>(R.FINAL_CONFIRMATION(episodeId), {}),
  rejectFinalFilm: (episodeId: string, reason: string) =>
    apiClient.post<Episode>(R.FINAL_REJECTION(episodeId), { reason: reason.trim() }),

  // ---- Publishing (steps 12–16) ----
  setCoinPrice: (episodeId: string, coinPrice: number) => apiClient.patch<unknown>(R.COIN_PRICE(episodeId), { coinPrice }),
  setAccessFlags: (episodeId: string, flags: { isFreeForMember: boolean }) =>
    apiClient.patch<unknown>(R.ACCESS_FLAGS(episodeId), flags),
  listPublications: (episodeId: string) => apiClient.get<Publication[]>(R.PUBLICATIONS(episodeId)),
  publish: (episodeId: string, scheduledAt?: string) =>
    apiClient.post<Publication>(R.PUBLICATIONS(episodeId), scheduledAt ? { scheduledAt } : {}),
  /** "Phát hành tất cả": releases every confirmed Final Film of the project once all its episodes are done. */
  publishAll: (projectId: string) => apiClient.post<{ released: number[] }>(R.PROJECT_PUBLICATIONS(projectId), {}),
  unpublish: (publicationId: string, input: { mode?: UnpublishMode; reason: UnpublishReason; note: string }) =>
    apiClient.post<Publication>(R.UNPUBLISH(publicationId), input),

  // ---- Lookups ----
  async listGenres(): Promise<ApiResponse<Genre[]>> {
    const res = await apiClient.get<Page<Genre>>(`${API_ROUTES.GENRES.LIST}?limit=100`);
    return { ...res, data: res.success ? res.data.data : [] };
  },
  /** One page of the genre catalog, sorted by name; `search` matches the name or the description. */
  pageGenres: (page: number, limit: number, search?: string, status: GenreStatus = 'active') =>
    apiClient.get<Page<Genre>>(
      `${API_ROUTES.GENRES.LIST}${queryString({ page, limit, search: search || undefined, status })}`,
    ),
  /** An existing name (ignoring case) answers with that genre; an archived one answers 409. */
  createGenre: (name: string) => apiClient.post<Genre>(API_ROUTES.GENRES.LIST, { name }),
  /** Admin: rename a genre or edit its description (an empty description clears it); films keep the genre. */
  updateGenre: (id: string, input: { name: string; description: string }) =>
    apiClient.patch<Genre>(`${API_ROUTES.GENRES.LIST}/${encodeURIComponent(id)}`, input),
  /** Admin: stop offering a genre in the pickers; films that have it keep it. */
  archiveGenre: (id: string) => apiClient.post<Genre>(`${API_ROUTES.GENRES.LIST}/${encodeURIComponent(id)}/archive`),
  restoreGenre: (id: string) => apiClient.post<Genre>(`${API_ROUTES.GENRES.LIST}/${encodeURIComponent(id)}/restore`),
  /** Admin: move the films and member preferences of a genre to `targetId`, then delete it. */
  mergeGenre: (id: string, targetId: string) =>
    apiClient.post<null>(`${API_ROUTES.GENRES.LIST}/${encodeURIComponent(id)}/merge`, { targetId }),
  /** Admin: delete a genre no film carries; one still on films answers 409. */
  deleteGenre: (id: string) => apiClient.delete<null>(`${API_ROUTES.GENRES.LIST}/${encodeURIComponent(id)}`),
  /** Active Content Managers the Admin can put in charge of a project (needs user:read). */
  listManagers: (search?: string) => listActive('CONTENT_MANAGER', search),
  getPlatformSettings: () => apiClient.get<PlatformSettings>(API_ROUTES.PLATFORM_SETTINGS),
  updatePlatformSettings: (input: Partial<PlatformSettings>) =>
    apiClient.patch<PlatformSettings>(API_ROUTES.PLATFORM_SETTINGS, input),
};
