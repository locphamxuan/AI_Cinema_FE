/**
 * Members' devices in the back office (MF-4): the Admin follows and manages them, the Staff only reads them.
 */
import { apiClient, ApiResponse } from './apiClient';
import { API_ROUTES } from '@/constants/apiRoutes';
import { queryString } from '@/lib/query';
import type { DeviceInput, DeviceListQuery, DeviceOverview, DevicePage, DeviceRow, MemberDevices } from '@/types/devices';

const ROUTES = API_ROUTES.ADMIN_DEVICES;

export const deviceAdminService = {
  /** Members with their devices, one row per member, the latest seen first. The Admin never renames a device. */
  list(query: DeviceListQuery = {}): Promise<ApiResponse<DevicePage>> {
    return apiClient.get<DevicePage>(`${ROUTES.LIST}${queryString({ ...query })}`);
  },

  /** Adds a device to a member; refused once the plan's device limit is full. */
  create(userId: string, input: DeviceInput): Promise<ApiResponse<DeviceRow>> {
    return apiClient.post<DeviceRow>(ROUTES.LIST, { userId, ...input });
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
