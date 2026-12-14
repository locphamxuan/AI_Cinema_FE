import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from '@/components/shell/AppShell';
import { StudiosPage } from '@/features/studio/components/StudiosPage';
import { routeFetch } from '@/tests/support/routeFetch';
import { fakeResponse } from '@/tests/support/fakeResponse';
import { signInAs } from '@/tests/support/signIn';
import { useAppStore } from '@/store/useAppStore';

const nav = vi.hoisted(() => ({ pathname: '/manager/studios' }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

const studio = (patch: object = {}) => ({
  id: 'st1',
  name: 'Studio Ánh Trăng',
  email: 'contact@anhtrang.vn',
  contactName: 'Chị Lan',
  phone: null,
  note: null,
  isActive: true,
  createdAt: '2026-10-01T00:00:00.000Z',
  _count: { projects: 0, handoffs: 0 },
  ...patch,
});

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ isAuthenticated: false, user: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('StudiosPage (BR-52)', () => {
  it('lets the Admin add a studio and delete only one nobody used', async () => {
    nav.pathname = '/admin/studios';
    signInAs('admin');
    const calls = routeFetch({ '/studios': [studio(), studio({ id: 'st2', name: 'Studio Đã Dùng', email: 'used@x.vn', _count: { projects: 2, handoffs: 3 } })] });
    render(<StudiosPage />);

    expect(await screen.findByText('Studio Ánh Trăng')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xoá Studio Ánh Trăng' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xoá Studio Đã Dùng' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Thêm Hãng phim/ }));
    const dialog = await screen.findByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'Lưu' });
    expect(save).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Tên Hãng phim/), 'Studio Mới');
    await userEvent.type(within(dialog).getByLabelText(/Email nhận hợp đồng/), 'moi@studio.vn');
    // The Admin never types the partner's tax or bank data: the studio fills its legal profile on Studio Web.
    expect(within(dialog).queryByLabelText('Mã số thuế')).not.toBeInTheDocument();
    expect(within(dialog).getByText(/do Hãng phim tự điền trên Cổng hãng phim/)).toBeInTheDocument();
    expect(save).toBeEnabled();
    await userEvent.click(save);
    const created = calls.find((c) => c.method === 'POST' && c.path === '/studios');
    expect(JSON.parse(created!.body as string)).toEqual({ name: 'Studio Mới', email: 'moi@studio.vn' });
  });

  it('shows the Admin the legal profile the studio filled in, read-only, and what still blocks signing', async () => {
    nav.pathname = '/admin/studios';
    signInAs('admin');
    routeFetch({ '/studios': [studio({ taxCode: '0319876543', address: '12 Nguyễn Huệ', bankAccount: '0123456789', bankName: null, representativeTitle: 'Giám đốc' })] });
    render(<StudiosPage />);

    expect(await screen.findByText(/Hồ sơ pháp lý chưa đủ/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hồ sơ pháp lý của Studio Ánh Trăng' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('0319876543');
    expect(dialog).toHaveTextContent('Còn thiếu, Hãng phim chưa ký được');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('edits how to reach a studio, never its legal profile, and refuses a malformed phone', async () => {
    nav.pathname = '/admin/studios';
    signInAs('admin');
    const calls = routeFetch({ '/studios': [studio({ taxCode: '0319876543', address: '12 Nguyễn Huệ', phone: '028 1234' })] });
    render(<StudiosPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Sửa Studio Ánh Trăng' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Người đại diện ký hợp đồng')).toHaveValue('Chị Lan');
    const save = within(dialog).getByRole('button', { name: 'Lưu' });
    await userEvent.clear(within(dialog).getByLabelText('Số điện thoại'));
    await userEvent.type(within(dialog).getByLabelText('Số điện thoại'), 'abc');
    expect(save).toBeDisabled();
    expect(within(dialog).getByText(/Chỉ gồm 6–30 chữ số/)).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText('Số điện thoại'));
    await userEvent.type(within(dialog).getByLabelText('Ghi chú'), 'Đối tác lâu năm');
    await userEvent.click(save);

    const updated = calls.find((c) => c.method === 'PATCH' && c.path === '/studios/st1');
    expect(JSON.parse(updated!.body as string)).toMatchObject({
      contactName: 'Chị Lan',
      note: 'Đối tác lâu năm',
    });
    expect(Object.keys(JSON.parse(updated!.body as string))).not.toEqual(expect.arrayContaining(['taxCode']));
    expect(JSON.parse(updated!.body as string)).not.toHaveProperty('phone');
  });

  it('asks before deleting a studio, offers no deactivation, and pages a long catalog', async () => {
    nav.pathname = '/admin/studios';
    signInAs('admin');
    const many = Array.from({ length: 16 }, (_, i) => studio({ id: `s${i}`, name: `Studio ${String(i).padStart(2, '0')}`, email: `s${i}@x.vn` }));
    const calls = routeFetch({ '/studios': many, '/studios/s0': {} });
    render(<StudiosPage />);

    await screen.findByText('Studio 00');
    expect(screen.queryByText('Studio 15')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Xoá Studio 00' }));
    const dialog = await screen.findByRole('dialog');
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá Hãng phim' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/studios/s0')).toBe(true));

    expect(screen.queryByRole('button', { name: 'Ngừng dùng' })).not.toBeInTheDocument();
    expect(screen.queryByText('Trạng thái')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Trang 2' }));
    expect(await screen.findByText('Studio 15')).toBeInTheDocument();
  });

  it('steps back a page when the last studio of the last page is deleted', async () => {
    nav.pathname = '/admin/studios';
    signInAs('admin');
    const many = Array.from({ length: 16 }, (_, i) => studio({ id: `s${i}`, name: `Studio ${String(i).padStart(2, '0')}`, email: `s${i}@x.vn` }));
    const routes: Record<string, unknown> = { '/studios': many, '/studios/s15': {} };
    routeFetch(routes);
    render(<StudiosPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Trang 2' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xoá Studio 15' }));
    routes['/studios'] = many.slice(0, 15);
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá Hãng phim' }));

    expect(await screen.findByText('Studio 00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trang 2' })).not.toBeInTheDocument();
  });

  it('sends one delete, however often the button is pressed', async () => {
    nav.pathname = '/admin/studios';
    signInAs('admin');
    let answer: (value: unknown) => void = () => undefined;
    const deletes: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'DELETE') {
          deletes.push(url);
          return new Promise((resolve) => (answer = resolve));
        }
        return fakeResponse([studio()]);
      }),
    );
    render(<StudiosPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá Studio Ánh Trăng' }));
    const confirm = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá Hãng phim' });
    await userEvent.click(confirm);
    await userEvent.click(confirm);
    expect(deletes).toHaveLength(1);
    expect(confirm).toBeDisabled();
    answer(fakeResponse({}));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the catalog read-only to Content Manager or an account that cannot manage it', async () => {
    nav.pathname = '/manager/studios';
    signInAs('manager');
    routeFetch({ '/studios': [studio()] });
    render(<StudiosPage />);

    expect(await screen.findByText('Studio Ánh Trăng')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm Hãng phim/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xoá Hãng phim/ })).not.toBeInTheDocument();
  });
});

describe('AppShell header', () => {
  it.each([
    ['manager', '/manager/projects', 'Quản lý nội dung'],
    ['admin', '/admin/permissions', 'Quản trị'],
    ['staff', '/staff', 'Vận hành'],
  ] as const)('shows the area label without the removed role pill for %s', (role, pathname, areaLabel) => {
    const area = role;
    nav.pathname = pathname;
    signInAs(role);
    routeFetch({});
    render(<AppShell area={area}><div /></AppShell>);

    expect(screen.getAllByText(areaLabel).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Vai trò của tài khoản')).not.toBeInTheDocument();
  });

  it('gives the Admin only sign out in the account menu: the Admin has no profile page', async () => {
    nav.pathname = '/admin/permissions';
    signInAs('admin');
    routeFetch({});
    render(<AppShell area="admin"><div /></AppShell>);

    await userEvent.click(screen.getByRole('button', { name: /^Tài khoản/ }));
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Đăng xuất']);
  });

  it('keeps the profile of the current area and sign out in the account menu of a Content Manager', async () => {
    nav.pathname = '/manager/projects';
    signInAs('manager');
    routeFetch({});
    render(<AppShell area="manager"><div /></AppShell>);

    await userEvent.click(screen.getByRole('button', { name: /^Tài khoản/ }));
    const items = screen.getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Hồ sơ tài khoản', 'Đăng xuất']);
    expect(items[0]).toHaveAttribute('href', '/manager/profile');
  });
});
