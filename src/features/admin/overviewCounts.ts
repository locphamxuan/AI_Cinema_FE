import type { ApiResponse } from '@/services/apiClient';
import { adminService } from '@/services/adminService';
import { productionService } from '@/services/productionService';
import type { MovieStatus, UserRole } from '@/types/production';

export interface OverviewCounts {
  projects: { total: number; producing: number; planning: number; completed: number; closed: number };
  accounts: { total: number; members: number; managers: number; office: number };
}

/** The API's total for a filter, read from one row: the counts stay right however many records there are. */
async function projects(status?: MovieStatus[]): Promise<ApiResponse<number>> {
  const res = await productionService.listProjects({ limit: 1, status });
  return { ...res, data: res.success ? res.data.meta.totalItems : 0 };
}

async function accounts(role?: UserRole): Promise<ApiResponse<number>> {
  const res = await adminService.listAccounts({ limit: 1, role });
  return { ...res, data: res.success ? res.data.meta.totalItems : 0 };
}

/** Projects by stage and accounts by role for the Admin overview, counted by the API. */
export async function loadOverviewCounts(): Promise<ApiResponse<OverviewCounts>> {
  const all = await Promise.all([
    projects(),
    projects(['IN_PRODUCTION', 'UNDER_REVISION']),
    projects(['DRAFT']),
    projects(['COMPLETED']),
    projects(['CANCELLED', 'STOPPED', 'REMOVED']),
    accounts(),
    accounts('MEMBER'),
    accounts('CONTENT_MANAGER'),
    accounts('STAFF'),
    accounts('ADMIN'),
  ]);
  const failed = all.find((res) => !res.success);
  const [total, producing, planning, completed, closed, accountTotal, members, managers, staff, admins] = all.map((r) => r.data);
  const counts: OverviewCounts = {
    projects: { total, producing, planning, completed, closed },
    accounts: { total: accountTotal, members, managers, office: staff + admins },
  };
  return failed ? { ...failed, data: counts } : { success: true, data: counts };
}
