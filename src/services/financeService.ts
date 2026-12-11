/** MF-5 Financial Dashboard of the Admin: profit per film, and the monthly studio revenue-share statements. */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import type { FilmFinanceReport } from '@/types/finance';
import type {
  AdjustmentInput,
  ContractFee,
  PaymentInput,
  ProjectFinance,
  SettlementOverview,
  StatementDetail,
  StatementSummary,
} from '@/types/settlement';

const F = API_ROUTES.FINANCE;

export const financeService = {
  films: () => apiClient.get<FilmFinanceReport>(F.FILMS),
  settlements: () => apiClient.get<SettlementOverview>(F.SETTLEMENTS),
  recalculate: (period: string) => apiClient.post<{ statements: number }>(F.RECALCULATE(period), {}),
  finalize: (period: string) => apiClient.post<{ statements: number }>(F.FINALIZE(period), {}),
  statementsOf: (period: string) => apiClient.get<StatementSummary[]>(F.PERIOD_STATEMENTS(period)),
  statement: (id: string) => apiClient.get<StatementDetail>(F.STATEMENT(id)),
  addAdjustment: (period: string, input: AdjustmentInput) => apiClient.post<unknown>(F.ADJUSTMENTS(period), input),
  removeAdjustment: (id: string) => apiClient.delete<null>(F.ADJUSTMENT(id)),
  payStatement: (id: string, input: PaymentInput) => apiClient.post<unknown>(F.STATEMENT_PAYMENTS(id), input),
  resolveDispute: (id: string, response: string) => apiClient.post<unknown>(F.RESOLVE_DISPUTE(id), { response }),
  contractFees: () => apiClient.get<ContractFee[]>(F.CONTRACT_FEES),
  payContractFee: (contractId: string, input: PaymentInput) =>
    apiClient.post<unknown>(F.CONTRACT_FEE_PAYMENTS(contractId), input),
  /** RS-13: a Content Manager's own project. */
  project: (projectId: string) => apiClient.get<ProjectFinance>(F.PROJECT(projectId)),
};
