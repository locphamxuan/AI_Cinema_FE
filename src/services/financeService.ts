/** MF-5 Financial Dashboard of the Admin: profit per film, and what the studios are owed (commissions, fixed fees). */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import type { FilmFinanceReport } from '@/types/finance';
import type { ContractFee, FilmCommission, PaymentInput, ProjectFinance } from '@/types/commission';

const F = API_ROUTES.FINANCE;

export const financeService = {
  films: () => apiClient.get<FilmFinanceReport>(F.FILMS),
  commissions: () => apiClient.get<FilmCommission[]>(F.COMMISSIONS),
  payCommission: (movieId: string, studioId: string, input: PaymentInput) =>
    apiClient.post<unknown>(F.COMMISSION_PAYMENTS(movieId), { ...input, studioId }),
  contractFees: () => apiClient.get<ContractFee[]>(F.CONTRACT_FEES),
  payContractFee: (contractId: string, input: PaymentInput) =>
    apiClient.post<unknown>(F.CONTRACT_FEE_PAYMENTS(contractId), input),
  /** RS-13: a Content Manager's own project. */
  project: (projectId: string) => apiClient.get<ProjectFinance>(F.PROJECT(projectId)),
};
