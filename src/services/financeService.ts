/** MF-5 Financial Dashboard of the Admin: profit per film, and the commission each studio earns per film. */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import type { FilmFinanceReport } from '@/types/finance';
import type { FilmCommission, ProjectFinance } from '@/types/commission';

const F = API_ROUTES.FINANCE;

export const financeService = {
  films: () => apiClient.get<FilmFinanceReport>(F.FILMS),
  commissions: () => apiClient.get<FilmCommission[]>(F.COMMISSIONS),
  /** RS-13: a Content Manager's own project. */
  project: (projectId: string) => apiClient.get<ProjectFinance>(F.PROJECT(projectId)),
};
