/**
 * Members' devices in the back office (MF-4): the Admin follows and manages them, the Staff only reads them.
 */
import { apiClient, ApiResponse } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import { queryString } from '@/lib/query';
import type { DeviceListQuery, DeviceOverview, DevicePage, MemberDevices } from '@/types/devices';

const ROUTES = API_ROUTES.ADMIN_DEVICES;

export const deviceAdminService = {
  /** Members with their devices, one row per member, the latest seen first. The Admin never adds or renames one. */
  list(query: DeviceListQuery = {}): Promise<ApiResponse<DevicePage>> {
    return apiClient.get<DevicePage>(`${ROUTES.LIST}${queryString({ ...query })}`);
  },

  overview(): Promise<ApiResponse<DeviceOverview>> {
    return apiClient.get<DeviceOverview>(ROUTES.OVERVIEW);
  },

  memberDevices(userId: string): Promise<ApiResponse<MemberDevices>> {
    return apiClient.get<MemberDevices>(ROUTES.MEMBER(userId));
  },

  /** Ends what the device plays and signs it out; the member gets a notification. */
  removeDevice(userId: string, deviceId: string): Promise<ApiResponse<null>> {
    return apiClient.delete<null>(ROUTES.DEVICE(userId, deviceId));
  },

  endStream(userId: string, sessionId: string): Promise<ApiResponse<null>> {
    return apiClient.post<null>(ROUTES.END_STREAM(userId, sessionId), {});
  },
};
