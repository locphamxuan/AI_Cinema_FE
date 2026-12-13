import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NAVIGATION } from '@/components/shell/navigation';
import { TooltipProvider } from '@/components/shadcn/tooltip';
import { toast } from '@/components/ui/Toast';
import { DeviceTablePanel } from '@/features/devices/DeviceTablePanel';
import { fakeResponse } from '@/tests/support/fakeResponse';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const MEMBER = { id: 'u1', fullName: 'An', email: 'an@test.vn' };
const DEVICE = { id: 'd1', name: 'Galaxy A55', platform: 'ANDROID', createdAt: '2026-01-01T00:00:00Z', lastSeenAt: '2026-02-01T00:00:00Z' };
const TABLET = { ...DEVICE, id: 'd2', name: 'Galaxy Tab' };
const ROW = { member: MEMBER, devices: [DEVICE, TABLET] };
const renderTable = () =>
  render(
    <TooltipProvider delayDuration={0}>
      <DeviceTablePanel />
    </TooltipProvider>,
  );

type Call = { method: string; path: string; search: URLSearchParams; body: unknown };
let calls: Call[];

/** The device endpoints; `write` answers every POST and DELETE. */
function serve({ items = [ROW], total = items.length, write = () => fakeResponse({ ...DEVICE, user: MEMBER }) }: { items?: unknown[]; total?: number; write?: () => unknown } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const { pathname, searchParams } = new URL(url, 'http://x');
      const method = init?.method ?? 'GET';
      const path = pathname.replace(/^\/api/, '');
      calls.push({ method, path, search: searchParams, body: init?.body ? JSON.parse(init.body as string) : undefined });
      if (method !== 'GET') return write();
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

describe('Device table (MF-4, Admin)', () => {
  it('lists each member once with all their devices, and asks the server for the search and the page', async () => {
    serve({ total: 45 });
    renderTable();

    const row = (await screen.findByText('Galaxy A55')).closest('tr')!;
    expect(screen.getAllByText('an@test.vn')).toHaveLength(1);
    expect(row).toHaveTextContent('Galaxy Tab');
    expect(row).toHaveTextContent('Android');
    expect(row).toHaveTextContent('2 thiết bị');
    expect(screen.queryByRole('button', { name: /^(Sửa|Thêm)/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(listed().at(-1)!.search.get('page')).toBe('2'));

    await userEvent.type(screen.getByLabelText('Tìm theo thiết bị, tên hoặc email thành viên'), 'galaxy');
    await waitFor(() => expect(listed().at(-1)!.search.get('search')).toBe('galaxy'));
    expect(listed().at(-1)!.search.get('page')).toBe('1');
  });

  it('shows the full ID of a device on focus or hover, so two phones of one model are told apart', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    serve({ items: [{ member: MEMBER, devices: [DEVICE, { ...DEVICE, id: 'd2-full-id' }] }] });
    renderTable();
    const [, second] = await screen.findAllByText('Galaxy A55');
    expect(screen.queryByText('d2-full-id')).not.toBeInTheDocument();
    await userEvent.hover(second);
    expect((await screen.findAllByText('d2-full-id')).length).toBeGreaterThan(0);
  });

  it('removes a device only after a confirm', async () => {
    serve({ write: () => fakeResponse(null, 204) });
    renderTable();
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ Galaxy A55' }));
    const confirm = await screen.findByRole('dialog', { name: /Gỡ thiết bị "Galaxy A55"/ });
    expect(sent('DELETE')).toHaveLength(0);
    await userEvent.click(within(confirm).getByRole('button', { name: 'Gỡ thiết bị' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã gỡ thiết bị'));
    expect(sent('DELETE')).toMatchObject([{ path: '/admin/members/u1/devices/d1' }]);
  });

  it('tells an empty table from a search without a match', async () => {
    serve({ items: [] });
    renderTable();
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
