import type { MemberDevices } from '@/types/devices';

const PAST = '2026-01-01T00:00:00Z';

/** A member on a 4-device plan: two Android phones, the second one playing, flagged for limit refusals. */
export function memberDevices(overrides: Partial<MemberDevices> = {}): MemberDevices {
  return {
    member: { id: 'u1', fullName: 'An', email: 'an@test.vn' },
    limits: { maxRegisteredDevices: 4, maxConcurrentStreams: 2, maxNewDevicesPer30Days: 6 },
    devices: [
      { id: 'd1', name: 'Galaxy A55', platform: 'ANDROID', createdAt: PAST, lastSeenAt: PAST },
      { id: 'd2', name: 'Pixel 8', platform: 'ANDROID', createdAt: PAST, lastSeenAt: PAST },
    ],
    activeSessions: [
      {
        id: 's1',
        deviceId: 'd2',
        startedAt: PAST,
        lastHeartbeatAt: PAST,
        positionSeconds: 754,
        durationSeconds: 2700,
        episode: { id: 'e3', title: 'T3', episodeNumber: 3, movieTitle: 'Phim A' },
      },
    ],
    activity: { windowDays: 30, newDevices: 2, removedDevices: 0, limitRefusals: 3, signals: ['LIMIT_REFUSALS'] },
    ...overrides,
  };
}
