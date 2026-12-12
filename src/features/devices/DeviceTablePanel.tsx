'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { DataPagination } from '@/components/data/DataPagination';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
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
import type { DeviceRow } from '@/types/devices';
import { DeviceFormModal } from './DeviceFormModal';
import { PLATFORM_FILTER_OPTIONS, platformLabel } from './devicePlatforms';

const PAGE_SIZE = 20;

/** Every member device (MF-4): the Admin searches, adds, renames and removes them; reading needs user:read only. */
export function DeviceTablePanel() {
  const canManage = useCan()(PERMISSION.USER_MANAGE);
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<DeviceRow | 'new' | null>(null);
  const [removing, setRemoving] = useState<DeviceRow | null>(null);
  const query = useDebounced(search.trim());
  const devices = useResource(`admin:devices:${platform}:${page}:${query}`, () =>
    deviceAdminService.list({ search: query, platform, page, pageSize: PAGE_SIZE }),
  );
  const { busy, run } = useAction({ onStale: devices.reload });
  const data = devices.data;

  const remove = async () => {
    if (!removing) return;
    const done = await run(() => deviceAdminService.removeDevice(removing.user.id, removing.id), 'Đã gỡ thiết bị');
    setRemoving(null);
    if (!done) return;
    // The last row of a later page leaves that page empty: go back one.
    if (data?.items.length === 1 && page > 1) setPage(page - 1);
    else await devices.reload();
  };

  return (
    <Panel
      title="Danh sách thiết bị"
      description={data ? `${data.total} thiết bị của thành viên, thiết bị hoạt động gần nhất xếp trước.` : 'Thiết bị của thành viên.'}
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
          {canManage && (
            <Button size="sm" onClick={() => setEditing('new')}>
              Thêm thiết bị
            </Button>
          )}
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
                <TableHead>Thiết bị</TableHead>
                <TableHead>Nền tảng</TableHead>
                <TableHead>Thành viên</TableHead>
                <TableHead>Đăng ký lúc</TableHead>
                <TableHead>Hoạt động gần nhất</TableHead>
                {canManage && <TableHead className="text-right">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((device) => (
                <TableRow key={device.id}>
                  <TableCell className="max-w-56 font-medium whitespace-normal">{device.name}</TableCell>
                  <TableCell>{platformLabel(device.platform)}</TableCell>
                  <TableCell>
                    <p className="font-medium">{device.user.fullName}</p>
                    <p className="text-muted-foreground">{device.user.email}</p>
                  </TableCell>
                  <TableCell className="tabular-nums">{formatDateTime(device.createdAt)}</TableCell>
                  <TableCell className="tabular-nums">{formatDateTime(device.lastSeenAt)}</TableCell>
                  {canManage && (
                    <TableCell className="text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" aria-label={`Sửa ${device.name}`} onClick={() => setEditing(device)}>
                        Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Gỡ ${device.name}`}
                        onClick={() => setRemoving(device)}
                        className="text-destructive"
                      >
                        Gỡ
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataPagination
            page={page}
            totalPages={Math.max(1, Math.ceil(data.total / PAGE_SIZE))}
            totalItems={data.total}
            pageSize={PAGE_SIZE}
            unit="thiết bị"
            onChange={setPage}
          />
        </>
      )}
      {editing && <DeviceFormModal device={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={devices.reload} />}
      {removing && (
        <ConfirmModal
          open
          tone="danger"
          title={`Gỡ thiết bị "${removing.name}"?`}
          description="Thiết bị này bị đăng xuất ngay, phim đang phát trên đó bị dừng và thiết bị được gỡ khỏi tài khoản."
          details={[['Thành viên', `${removing.user.fullName} · ${removing.user.email}`]]}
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
