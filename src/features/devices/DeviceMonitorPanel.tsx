'use client';

import { useState } from 'react';
import { MonitorPlay, Smartphone, Users } from 'lucide-react';
import { StatCard } from '@/components/data/StatCard';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useResource } from '@/hooks/useResource';
import { formatNumber } from '@/lib/format';
import { deviceAdminService } from '@/services/deviceAdminService';
import type { MemberDevices } from '@/types/devices';
import { MemberDevicesModal } from './MemberDevicesSection';
import { SIGNAL_LABEL } from './MemberDevicesView';

/**
 * The Admin's device monitor (MF-4): registered devices and live streams of the whole platform, and the member
 * accounts whose device activity of the last 30 days looks like a shared account. Each opens its device list.
 */
export function DeviceMonitorPanel() {
  const overview = useResource('admin:device-overview', () => deviceAdminService.overview());
  const [viewing, setViewing] = useState<MemberDevices['member'] | null>(null);
  const data = overview.data;

  return (
    <div className="space-y-6">
      {overview.error && <ErrorNote message={overview.error} onRetry={overview.reload} />}
      {overview.loading && !data && <Loading label="Đang tải thống kê thiết bị…" />}
      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Thiết bị đã đăng ký" value={formatNumber(data.registeredDevices)} icon={Smartphone} />
            <StatCard label="Thành viên có thiết bị" value={formatNumber(data.membersWithDevices)} icon={Users} />
            <StatCard label="Đang xem ngay lúc này" value={formatNumber(data.liveStreams)} unit="luồng" icon={MonitorPlay} />
          </div>
          <Panel
            title="Tài khoản có dấu hiệu dùng chung"
            description={`Thành viên trong ${data.windowDays} ngày qua bị chặn vì giới hạn thiết bị từ 3 lần, hoặc thêm/gỡ từ 3 máy.`}
            actions={
              <Button size="sm" variant="secondary" onClick={overview.reload}>
                Tải lại
              </Button>
            }
          >
            {data.flaggedAccounts.length === 0 ? (
              <Empty>Không có tài khoản nào đáng chú ý.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs table-cells">
                  <thead className="text-left text-muted-foreground">
                    <tr>
                      <th className="py-2 font-medium">Thành viên</th>
                      <th className="py-2 font-medium">Dấu hiệu</th>
                      <th className="py-2 font-medium tabular-nums">Thêm máy</th>
                      <th className="py-2 font-medium tabular-nums">Gỡ máy</th>
                      <th className="py-2 font-medium tabular-nums">Bị chặn</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.flaggedAccounts.map((row) => (
                      <tr key={row.member.id} className="hover:bg-accent/50">
                        <td className="py-2.5">
                          <span className="block font-medium text-foreground">{row.member.fullName}</span>
                          <span className="text-[11px] text-muted-foreground">{row.member.email}</span>
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {row.signals.map((signal) => (
                              <Badge key={signal} tone="rose">
                                {SIGNAL_LABEL[signal]}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 tabular-nums">{row.newDevices}</td>
                        <td className="py-2.5 tabular-nums">{row.removedDevices}</td>
                        <td className="py-2.5 tabular-nums">{row.limitRefusals}</td>
                        <td className="py-2.5 text-right">
                          <Button size="sm" variant="secondary" onClick={() => setViewing(row.member)}>
                            Xem thiết bị
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
      {viewing && (
        <MemberDevicesModal
          member={viewing}
          onClose={() => {
            setViewing(null);
            overview.reload();
          }}
        />
      )}
    </div>
  );
}
