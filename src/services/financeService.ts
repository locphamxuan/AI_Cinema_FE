/** MF-5 Financial Dashboard of the Admin: profit per film (BR-48 monthly-plan share included). */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import type { FilmFinanceReport } from '@/types/finance';

const F = API_ROUTES.FINANCE;

export const financeService = {
  films: () => apiClient.get<FilmFinanceReport>(F.FILMS),
};

