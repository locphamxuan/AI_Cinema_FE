import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NAVIGATION } from '@/components/shell/navigation';
import { toast } from '@/components/ui/Toast';
import { DeviceTablePanel } from '@/features/devices/DeviceTablePanel';
import { fakeResponse } from '@/tests/support/fakeResponse';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const MEMBER = { id: 'u1', fullName: 'An', email: 'an@test.vn' };
const DEVICE = {
  id: 'd1', name: 'Galaxy A55', platform: 'ANDROID', createdAt: '2026-01-01T00:00:00Z', lastSeenAt: '2026-02-01T00:00:00Z', user: MEMBER,
};
const refusal = (reason: string, details = {}) =>
  fakeResponse({ error: { code: 'FORBIDDEN', message: 'Refused', details: { reason, ...details } } }, 403);

type Call = { method: string; path: string; search: URLSearchParams; body: unknown };
let calls: Call[];

/** The device endpoints; `write` answers every POST, PATCH and DELETE. */
function serve({ items = [DEVICE], total = items.length, write = () => fakeResponse(DEVICE) }: { items?: unknown[]; total?: number; write?: () => unknown } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const { pathname, searchParams } = new URL(url, 'http://x');
      const method = init?.method ?? 'GET';
      const path = pathname.replace(/^\/api/, '');
      calls.push({ method, path, search: searchParams, body: init?.body ? JSON.parse(init.body as string) : undefined });
      if (method !== 'GET') return write();
      if (path === '/users') return fakeResponse({ data: [MEMBER], meta: { totalItems: 1, currentPage: 1, totalPages: 1, itemsPerPage: 6 } });
      return fakeResponse({ items, total, page: 1, pageSize: 20 });
    }),
  );
}
const sent = (method: string) => calls.filter((c) => c.method === method);
const listed = () => calls.filter((c) => c.method === 'GET' && c.path === '/admin/devices');

beforeEach(() => {
  calls = [];
  signInAs('admin');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function fillNewDevice() {
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm thiết bị' }));
  const dialog = await screen.findByRole('dialog', { name: 'Thêm thiết bị' });
  const submit = within(dialog).getByRole('button', { name: 'Thêm thiết bị' });
  expect(submit).toBeDisabled();
  await userEvent.click(await within(dialog).findByRole('button', { name: /an@test.vn/ }));
  await userEvent.type(within(dialog).getByLabelText('Tên thiết bị'), 'Pixel 8');
  await userEvent.click(submit);
  return dialog;
}

describe('Device table (MF-4, Admin)', () => {
  it('lists each device with its member, and asks the server for the search and the page', async () => {
    serve({ total: 45 });
    render(<DeviceTablePanel />);

    const row = (await screen.findByText('Galaxy A55')).closest('tr')!;
    expect(row).toHaveTextContent('Android');
    expect(row).toHaveTextContent('An');
    expect(row).toHaveTextContent('an@test.vn');
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(listed().at(-1)!.search.get('page')).toBe('2'));

    await userEvent.type(screen.getByLabelText('Tìm theo thiết bị, tên hoặc email thành viên'), 'galaxy');
    await waitFor(() => expect(listed().at(-1)!.search.get('search')).toBe('galaxy'));
    expect(listed().at(-1)!.search.get('page')).toBe('1');
  });

  it('adds a device to the member picked by name or email', async () => {
    serve();
    render(<DeviceTablePanel />);
    await fillNewDevice();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã thêm thiết bị'));
    expect(calls.find((c) => c.path === '/users')!.search.get('filter.role')).toBe('$eq:MEMBER');
    expect(sent('POST')).toMatchObject([{ path: '/admin/devices', body: { userId: 'u1', name: 'Pixel 8', platform: 'ANDROID' } }]);
    await waitFor(() => expect(listed()).toHaveLength(2));
  });

  it.each([
    ['DEVICE_LIMIT_REACHED', { registeredDevices: 4, maxRegisteredDevices: 4 }, /hết số thiết bị của gói \(4\/4 máy\)/],
    ['DEVICE_CHANGE_LIMIT_REACHED', { windowDays: 30 }, /trong 30 ngày/],
    ['DEVICE_PLATFORM_NOT_SUPPORTED', {}, /điện thoại Android/],
  ])('keeps the dialog open and explains %s', async (reason, details, message) => {
    serve({ write: () => refusal(reason, details) });
    render(<DeviceTablePanel />);
    const dialog = await fillNewDevice();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thêm được thiết bị', expect.stringMatching(message)));
    expect(dialog).toBeInTheDocument();
  });

  it('renames a device, sending only what changed', async () => {
    serve();
    render(<DeviceTablePanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa Galaxy A55' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa thiết bị' });
    const save = within(dialog).getByRole('button', { name: 'Lưu' });
    expect(save).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Tên thiết bị'), ' 5G');
    await userEvent.click(save);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã lưu thiết bị'));
    expect(sent('PATCH')).toMatchObject([{ path: '/admin/members/u1/devices/d1', body: { name: 'Galaxy A55 5G' } }]);
  });

  it('removes a device only after a confirm', async () => {
    serve({ write: () => fakeResponse(null, 204) });
    render(<DeviceTablePanel />);
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ Galaxy A55' }));
    const confirm = await screen.findByRole('dialog', { name: /Gỡ thiết bị "Galaxy A55"/ });
    expect(sent('DELETE')).toHaveLength(0);
    await userEvent.click(within(confirm).getByRole('button', { name: 'Gỡ thiết bị' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã gỡ thiết bị'));
    expect(sent('DELETE')).toMatchObject([{ path: '/admin/members/u1/devices/d1' }]);
  });

  it('tells an empty table from a search without a match', async () => {
    serve({ items: [] });
    render(<DeviceTablePanel />);
    expect(await screen.findByText('Chưa có thành viên nào đăng ký thiết bị.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Tìm theo thiết bị, tên hoặc email thành viên'), 'x');
    expect(await screen.findByText('Không có thiết bị nào khớp bộ lọc.')).toBeInTheDocument();
  });
});

describe('Profile entry in the sidebar', () => {
  const hrefs = (area: keyof typeof NAVIGATION) => NAVIGATION[area].flatMap((g) => g.items.map((i) => i.href));

  it('is gone for the Admin and kept for the other roles', () => {
    expect(hrefs('admin')).not.toContain('/admin/profile');
    expect(hrefs('manager')).toContain('/manager/profile');
    expect(hrefs('staff')).toContain('/staff/profile');
  });
});
