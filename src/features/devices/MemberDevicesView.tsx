'use client';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime, formatDuration } from '@/lib/format';
import type { MemberDevices, SharingSignal } from '@/types/devices';

export const SIGNAL_LABEL: Record<SharingSignal, string> = {
  LIMIT_REFUSALS: 'Hay chạm giới hạn thiết bị',
  DEVICE_CHURN: 'Thêm/gỡ máy nhiều lần',
};

const platformLabel = (platform: string) => (platform === 'ANDROID' ? 'Android' : platform);

type Session = MemberDevices['activeSessions'][number];

function watching(session: Session): string {
  const { movieTitle, episodeNumber } = session.episode;
  const at = session.durationSeconds
    ? `${formatDuration(session.positionSeconds)} / ${formatDuration(session.durationSeconds)}`
    : formatDuration(session.positionSeconds);
  return `${movieTitle} · Tập ${episodeNumber} · ${at}`;
}

export interface DeviceActions {
  onRemove: (device: MemberDevices['devices'][number]) => void;
  onEndStream: (session: Session) => void;
}

/**
 * One member's devices (MF-4): how many of the plan's slots they use, what each device is playing now and the device
 * activity of the last 30 days. Without `actions` it is read-only, as the Staff sees it.
 */
export function MemberDevicesView({ data, actions }: { data: MemberDevices; actions?: DeviceActions }) {
  const { limits, devices, activeSessions, activity } = data;
  const playingOn = new Map(activeSessions.map((s) => [s.deviceId, s]));
  const elsewhere = activeSessions.filter((s) => !devices.some((d) => d.id === s.deviceId));

  return (
    <div className="space-y-3 text-xs">
      <p className="text-sm font-medium">
        Đã đăng ký {devices.length}/{limits.maxRegisteredDevices} máy · Đang xem {activeSessions.length}/
        {limits.maxConcurrentStreams}
      </p>
      <p className="text-muted-foreground">
        {activity.windowDays} ngày qua: thêm {activity.newDevices}
        {limits.maxNewDevicesPer30Days ? `/${limits.maxNewDevicesPer30Days}` : ''} máy mới, gỡ {activity.removedDevices}{' '}
        máy, bị chặn vì giới hạn {activity.limitRefusals} lần.
      </p>
      {activity.signals.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activity.signals.map((signal) => (
            <Badge key={signal} tone="rose" dot>
              {SIGNAL_LABEL[signal]}
            </Badge>
          ))}
        </div>
      )}
      {devices.length === 0 ? (
        <p className="text-muted-foreground">Chưa có thiết bị.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {devices.map((device) => {
            const session = playingOn.get(device.id);
            return (
              <li key={device.id} className="flex items-start justify-between gap-3 p-2.5">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-medium text-foreground">
                    {device.name} ({platformLabel(device.platform)})
                  </p>
                  <p className="text-muted-foreground">
                    Thêm ngày {formatDateTime(device.createdAt)} · Dùng lần cuối {formatDateTime(device.lastSeenAt)}
                  </p>
                  {session && <Badge tone="emerald" dot>{`Đang xem: ${watching(session)}`}</Badge>}
                </div>
                {actions && (
                  <div className="flex shrink-0 flex-col gap-1.5">
                    {session && (
                      <Button size="sm" variant="secondary" onClick={() => actions.onEndStream(session)}>
                        Dừng phát
                      </Button>
                    )}
                    <Button size="sm" variant="danger" onClick={() => actions.onRemove(device)}>
                      Gỡ thiết bị
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {elsewhere.map((session) => (
        <div key={session.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-2.5">
          <span>Đang xem trên thiết bị đã gỡ: {watching(session)}</span>
          {actions && (
            <Button size="sm" variant="secondary" onClick={() => actions.onEndStream(session)}>
              Dừng phát
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
