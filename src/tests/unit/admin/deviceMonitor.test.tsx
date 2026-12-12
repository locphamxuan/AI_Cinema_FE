import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { AccountDetailModal } from '@/features/admin/components/AccountDetailModal';
import { DeviceMonitorPanel } from '@/features/devices/DeviceMonitorPanel';
import { StaffMembersLookup } from '@/features/staff/components/StaffMembersLookup';
import { mockApi } from '@/tests/support/mockApi';
import { memberDevices } from '@/tests/support/memberDevices';
import { signInAs } from '@/tests/support/signIn';

vi.mock('@/components/ui/Toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const overview = {
  windowDays: 30,
  registeredDevices: 12,
  membersWithDevices: 7,
  liveStreams: 3,
  flaggedAccounts: [
    {
      member: { id: 'u1', fullName: 'An', email: 'an@test.vn' },
      newDevices: 4,
      removedDevices: 3,
      limitRefusals: 5,
      signals: ['LIMIT_REFUSALS', 'DEVICE_CHURN'],
    },
  ],
};
const account = { id: 'u1', email: 'an@test.vn', fullName: 'An', isActive: true, createdAt: '2026-01-01T00:00:00Z' };
const methods = (fetchMock: ReturnType<typeof mockApi>, method: string) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === method).map(([url]) => new URL(url, 'http://x').pathname);

describe('Device monitor (MF-4, Admin)', () => {
  it('shows the platform totals and the accounts that look shared', async () => {
    signInAs('admin');
    mockApi({ 'GET /admin/devices/overview': overview });
    render(<DeviceMonitorPanel />);

    expect(await screen.findByText('Thiết bị đã đăng ký')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('an@test.vn')).toBeInTheDocument();
    expect(screen.getByText('Hay chạm giới hạn thiết bị')).toBeInTheDocument();
    expect(screen.getByText('Thêm/gỡ thiết bị nhiều lần')).toBeInTheDocument();
  });

  it('says when no account looks shared', async () => {
    signInAs('admin');
    mockApi({ 'GET /admin/devices/overview': { ...overview, flaggedAccounts: [] } });
    render(<DeviceMonitorPanel />);

    expect(await screen.findByText('Không có tài khoản nào đáng chú ý.')).toBeInTheDocument();
  });

  it('removes a flagged member’s device after a confirm and tells the Admin the member was notified', async () => {
    signInAs('admin');
    const fetchMock = mockApi({
      'GET /admin/devices/overview': overview,
      'GET /admin/members/u1/devices': memberDevices(),
      'DELETE /admin/members/u1/devices/d1': null,
    });
    render(<DeviceMonitorPanel />);

    await userEvent.click(await screen.findByRole('button', { name: 'Xem thiết bị' }));
    expect(await screen.findByText('Đã đăng ký 2/4 thiết bị · Đang xem 1/2')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Gỡ thiết bị' })[0]);
    const confirm = await screen.findByRole('dialog', { name: /Gỡ thiết bị "Galaxy A55"/ });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Gỡ thiết bị' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Đã gỡ thiết bị', 'Thành viên đã nhận thông báo.'));
    expect(methods(fetchMock, 'DELETE')).toEqual(['/api/admin/members/u1/devices/d1']);
  });

  it('ends a stream from the account card and reports a refusal', async () => {
    signInAs('admin');
    const fetchMock = mockApi({
      'GET /admin/wallets/u1': null,
      'GET /admin/members/u1/devices': memberDevices(),
    });
    render(<AccountDetailModal account={{ ...account, role: 'MEMBER' }} onClose={() => undefined} />);

    expect(await screen.findByText('Đang xem: Phim A · Tập 3 · 12:34 / 45:00')).toBeInTheDocument();
    // The plan's new-device limit next to what the member added in the window.
    expect(screen.getByText(/thêm 2\/6 thiết bị mới/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dừng phát' }));
    const confirm = await screen.findByRole('dialog', { name: 'Dừng phiên xem này?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Dừng phát' }));

    // The route is missing from the mock, so the API answers 404: the Admin is told it did not happen.
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thực hiện được', expect.any(String)));
    expect(methods(fetchMock, 'POST')).toEqual(['/api/admin/members/u1/streams/s1/end']);
  });

  it('shows no device section on a staff account card', async () => {
    signInAs('admin');
    mockApi({ 'GET /admin/wallets/u2': null });
    render(<AccountDetailModal account={{ ...account, id: 'u2', role: 'STAFF' }} onClose={() => undefined} />);

    expect(await screen.findByText('Chi tiết tài khoản')).toBeInTheDocument();
    expect(screen.queryByText('Thiết bị')).not.toBeInTheDocument();
  });
});

describe('Member devices for the Staff (read-only)', () => {
  it('opens a member’s devices from the lookup without any button that acts on them', async () => {
    signInAs('staff');
    mockApi({
      'GET /users': { data: [{ ...account, role: 'MEMBER' }], meta: { totalItems: 1, currentPage: 1, totalPages: 1, itemsPerPage: 20 } },
      'GET /admin/subscriptions': { data: [], meta: { totalItems: 0, currentPage: 1, totalPages: 1, itemsPerPage: 200 } },
      'GET /admin/members/u1/devices': memberDevices(),
    });
    render(<StaffMembersLookup />);

    await userEvent.click(await screen.findByRole('button', { name: 'Thiết bị' }));
    const dialog = await screen.findByRole('dialog', { name: 'Thiết bị của thành viên' });
    expect(await within(dialog).findByText('Galaxy A55 (Android)')).toBeInTheDocument();
    expect(within(dialog).getByText('Hay chạm giới hạn thiết bị')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Gỡ thiết bị' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Dừng phát' })).not.toBeInTheDocument();
  });
});
