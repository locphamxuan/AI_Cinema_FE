/** GET /admin/members/:userId/devices - one member's devices as the back office sees them (MF-4). */
export interface MemberDevices {
  member: { id: string; fullName: string; email: string };
  /** `maxNewDevicesPer30Days` is null when the member's plan sets no such limit. */
  limits: { maxRegisteredDevices: number; maxConcurrentStreams: number; maxNewDevicesPer30Days: number | null };
  devices: { id: string; name: string; platform: string; createdAt: string; lastSeenAt: string }[];
  activeSessions: {
    id: string;
    deviceId: string | null;
    startedAt: string;
    lastHeartbeatAt: string | null;
    positionSeconds: number;
    durationSeconds: number | null;
    episode: { id: string; title: string; episodeNumber: number; movieTitle: string };
  }[];
  activity: DeviceActivity & { windowDays: number };
}

/** Device events of the last `windowDays` days and why they look like a shared account. */
export interface DeviceActivity {
  newDevices: number;
  removedDevices: number;
  limitRefusals: number;
  signals: SharingSignal[];
}

export type SharingSignal = 'LIMIT_REFUSALS' | 'DEVICE_CHURN';

/** GET /admin/devices/overview - platform totals and the accounts that look shared (Admin). */
export interface DeviceOverview {
  windowDays: number;
  registeredDevices: number;
  liveStreams: number;
  flaggedAccounts: (DeviceActivity & { member: MemberDevices['member'] })[];
}

/** A device the Admin added (POST /admin/devices) and whose it is. */
export interface DeviceRow {
  id: string;
  name: string;
  platform: string;
  createdAt: string;
  lastSeenAt: string;
  user: MemberDevices['member'];
}

export type DeviceItem = MemberDevices['devices'][number];

/** One row of GET /admin/devices (13/12/2026): a member, once, with their devices, the latest seen first. */
export interface MemberDeviceRow {
  member: MemberDevices['member'];
  devices: DeviceItem[];
}

export interface DevicePage {
  items: MemberDeviceRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DeviceListQuery {
  /** Device name, member name or email. */
  search?: string;
  platform?: string;
  page?: number;
  pageSize?: number;
}

/** What the Admin enters for a device: its name (at most 120 characters) and its platform. */
export interface DeviceInput {
  name: string;
  platform: string;
}
