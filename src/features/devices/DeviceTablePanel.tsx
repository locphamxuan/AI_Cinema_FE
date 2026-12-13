'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { DataPagination } from '@/components/data/DataPagination';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/shadcn/tooltip';
import { Button } from '@/components/ui/Button';
import { fieldInputClass } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import { useAction } from '@/hooks/useAction';
import { useCan } from '@/hooks/useCan';
import { useDebounced } from '@/hooks/useDebounced';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/format';
import { PERMISSION } from '@/lib/permissions';
import { deviceAdminService } from '@/services/deviceAdminService';
import type { DeviceItem, MemberDevices } from '@/types/devices';
import { PLATFORM_FILTER_OPTIONS, platformLabel } from './devicePlatforms';

const PAGE_SIZE = 20;

type Removing = { device: DeviceItem; member: MemberDevices['member'] };

/**
 * The device's name, its full ID on hover or keyboard focus: two phones of the same model share a name, never an ID. It
 * is the ID of the registration; the X-Device-Id the phone signs its calls with stays on the server.
 */
function DeviceName({ device }: { device: DeviceItem }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="cursor-help underline decoration-muted-foreground/50 decoration-dotted underline-offset-4">
          {device.name}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        ID thiết bị: <span className="font-mono select-all">{device.id}</span>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Members with their devices (MF-4), one row per member since 13/12/2026: the Admin searches and removes devices,
 * never adds or renames one (a phone joins when its member signs in on it); reading needs user:read only.
 */
export function DeviceTablePanel() {
  const canManage = useCan()(PERMISSION.USER_MANAGE);
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState('');
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<Removing | null>(null);
  const query = useDebounced(search.trim());
  const devices = useResource(`admin:devices:${platform}:${page}:${query}`, () =>
    deviceAdminService.list({ search: query, platform, page, pageSize: PAGE_SIZE }),
  );
  const { busy, run } = useAction({ onStale: devices.reload });
  const data = devices.data;

  const remove = async () => {
    if (!removing) return;
    const done = await run(() => deviceAdminService.removeDevice(removing.member.id, removing.device.id), 'Đã gỡ thiết bị');
    setRemoving(null);
    if (!done) return;
    // The last device of the only member on a later page leaves that page empty: go back one.
    const lastOnPage = data?.items.length === 1 && data.items[0].devices.length === 1;
    if (lastOnPage && page > 1) setPage(page - 1);
    else await devices.reload();
  };

  return (
    <Panel
      title="Danh sách thiết bị"
      description={
        data ? `${data.total} thành viên có thiết bị, mỗi thành viên một dòng; ai dùng gần nhất xếp trước.` : 'Thiết bị của thành viên.'
      }
      actions={
        <>
          <label className="relative">
            <span className="sr-only">Tìm theo thiết bị, tên hoặc email thành viên</span>
            <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Thiết bị, tên hoặc email…"
              className={`${fieldInputClass} w-60 py-1.5 pl-8 text-xs`}
            />
          </label>
          <Select
            aria-label="Lọc theo nền tảng"
            value={platform}
            onChange={(value) => {
              setPlatform(value);
              setPage(1);
            }}
            options={PLATFORM_FILTER_OPTIONS}
            size="sm"
            className="w-40"
          />
        </>
      }
    >
      {devices.error && <ErrorNote message={devices.error} onRetry={devices.reload} />}
      {devices.loading && !data && <Loading label="Đang tải danh sách thiết bị…" />}
      {data?.items.length === 0 && (
        <Empty>{query || platform ? 'Không có thiết bị nào khớp bộ lọc.' : 'Chưa có thành viên nào đăng ký thiết bị.'}</Empty>
      )}
      {!!data?.items.length && (
        <>
          <Table className="text-xs">
            <TableHeader>
              <TableRow>
                <TableHead className="w-64">Thành viên</TableHead>
                <TableHead>Thiết bị</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map(({ member, devices: owned }) => (
                <TableRow key={member.id} className="align-top">
                  <TableCell>
                    <p className="font-medium">{member.fullName}</p>
                    <p className="text-muted-foreground">{member.email}</p>
                    <p className="mt-1 text-muted-foreground">{owned.length} thiết bị</p>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <ul className="divide-y divide-border">
                      {owned.map((device) => (
                        <li key={device.id} className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="font-medium">
                              <DeviceName device={device} /> <span className="font-normal text-muted-foreground">· {platformLabel(device.platform)}</span>
                            </p>
                            <p className="tabular-nums text-muted-foreground">
                              Đăng ký {formatDateTime(device.createdAt)} · Hoạt động gần nhất {formatDateTime(device.lastSeenAt)}
                            </p>
                          </div>
                          {canManage && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Gỡ ${device.name}`}
                              onClick={() => setRemoving({ device, member })}
                              className="shrink-0 text-destructive"
                            >
                              Gỡ
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataPagination
            page={page}
            totalPages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))}
            totalItems={data.total}
            pageSize={PAGE_SIZE}
            unit="thành viên"
            onChange={setPage}
          />
        </>
      )}
      {removing && (
        <ConfirmModal
          open
          tone="danger"
          title={`Gỡ thiết bị "${removing.device.name}"?`}
          description="Thiết bị này bị đăng xuất ngay, phim đang phát trên đó bị dừng và thiết bị được gỡ khỏi tài khoản."
          consequence="Thành viên nhận thông báo trong ứng dụng."
          confirmLabel="Gỡ thiết bị"
          busy={busy}
          onClose={() => setRemoving(null)}
          onConfirm={() => void remove()}
        />
      )}
    </Panel>
  );
}
