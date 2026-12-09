/** The regulatory AI label report of the Admin (Điều 44 Luật 134/2025/QH15, Điều 18 NĐ 142/2026/NĐ-CP). */
import { apiClient } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import { saveBlob } from '@/lib/format';
import type { AiLabelReport, AiLabelReportFilter } from '@/types/compliance';

const R = API_ROUTES.COMPLIANCE;

const query = ({ from, to }: AiLabelReportFilter) => `?${new URLSearchParams({ from, to }).toString()}`;

export const complianceService = {
  aiLabels: (filter: AiLabelReportFilter) => apiClient.get<AiLabelReport>(`${R.AI_LABELS}${query(filter)}`),
  /** Saves the same period as CSV for the regulator; false when it cannot be read. */
  downloadAiLabels: async (filter: AiLabelReportFilter): Promise<boolean> => {
    const blob = await apiClient.getBlob(`${R.AI_LABELS_CSV}${query(filter)}`);
    if (!blob) return false;
    saveBlob(blob, `bao-cao-nhan-ai_${filter.from}_${filter.to}.csv`);
    return true;
  },
};
