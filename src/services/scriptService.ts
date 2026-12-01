/**
 * Scripts are written per episode in the episode form (2026-12-01); "Hoàn tất kịch bản" checks every episode has one
 * and has the system send the studio its template contract. There is no script review.
 */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import type { CompleteScriptInput, CompleteScriptResult } from '@/types/production';

const R = API_ROUTES.PRODUCTION;

export const scriptService = {
  complete: (movieId: string, input: CompleteScriptInput) =>
    apiClient.post<CompleteScriptResult>(R.SCRIPT_COMPLETE(movieId), {
      ...(input.studioId ? { studioId: input.studioId } : {}),
      ...(input.terms?.trim() ? { terms: input.terms.trim() } : {}),
    }),
};
