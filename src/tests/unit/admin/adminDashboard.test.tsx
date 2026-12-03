import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccountsPanel } from '@/features/admin/components/AccountsPanel';
import { AdminMoviesPanel } from '@/features/admin/components/AdminMoviesPanel';
import { AppShell } from '@/components/shell/AppShell';
import { signInAs } from '@/tests/support/signIn';
import { useAppStore } from '@/store/useAppStore';
import { fakeResponse } from '@/tests/support/fakeResponse';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/permissions',
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

const account = {
  id: 'u1',
  email: 'creator09@aicinema.com',
  fullName: 'Lê Minh Châu',
  role: 'CONTENT_MANAGER',
  isActive: true,
  createdAt: '2026-10-01T00:00:00.000Z',
};

/** Answers by method and path; records every request. */
function routeFetch(routes: Record<string, { status?: number; body: unknown }>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://x').pathname.replace(/^\/api/, '');
    const hit = routes[`${init?.method ?? 'GET'} ${path}`] ?? { body: [] };
    const status = hit.status ?? 200;
    return fakeResponse(hit.body, status);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const page = (data: unknown[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 20 } });

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ isAuthenticated: false, user: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('AdminSidebar', () => {
  it('lists the Admin sections, the requests and settings merged into one each', () => {
    signInAs('admin');
    render(<AppShell area="admin"><div /></AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Menu Quản trị' });
    for (const label of ['Tài khoản & Phân quyền', 'Dự án phim', 'Quản lý phim', 'Cài đặt nền tảng']) {
      expect(within(nav).getByRole('link', { name: label })).toBeInTheDocument();
    }
    for (const merged of ['Cảnh báo giá', 'Đề xuất chờ duyệt', 'Yêu cầu thêm chi phí']) {
      expect(within(nav).queryByRole('link', { name: merged })).toBeNull();
    }
    expect(within(nav).getByRole('link', { name: 'Tài khoản & Phân quyền' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows the signed-in Admin, not a placeholder account', () => {
    signInAs('admin');
    render(<AppShell area="admin"><div /></AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Menu Quản trị' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByText('admin@test.vn')).toBeInTheDocument();
    expect(screen.getByText('Test admin')).toBeInTheDocument();
  });
});

describe('AccountsPanel', () => {
  it('creates a staff account with a valid password', async () => {
    signInAs('admin');
    const fetchMock = routeFetch({ 'GET /users': { body: page([account]) }, 'POST /users': { status: 201, body: account } });
    render(<AccountsPanel />);

    await userEvent.click(await screen.findByRole('button', { name: /Tạo tài khoản/ }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Họ tên'), 'Phạm Thu');
    await userEvent.type(within(dialog).getByLabelText('Email'), 'thu@aicinema.com');
    await userEvent.type(within(dialog).getByLabelText('Mật khẩu ban đầu'), '12345678');
    const submit = within(dialog).getByRole('button', { name: 'Tạo tài khoản' });
    // A password needs a letter and a digit.
    expect(submit).toBeDisabled();
    await userEvent.clear(within(dialog).getByLabelText('Mật khẩu ban đầu'));
    await userEvent.type(within(dialog).getByLabelText('Mật khẩu ban đầu'), 'Thu@2026');
    await userEvent.click(submit);

    const post = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
    expect(JSON.parse((post![1] as RequestInit).body as string)).toEqual({
      fullName: 'Phạm Thu',
      email: 'thu@aicinema.com',
      role: 'CONTENT_MANAGER',
      password: 'Thu@2026',
    });
  });

  it('asks before deleting and calls DELETE', async () => {
    signInAs('admin');
    const fetchMock = routeFetch({ 'GET /users': { body: page([account]) }, 'DELETE /users/u1': { status: 204, body: null } });
    render(<AccountsPanel />);

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá Lê Minh Châu' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá tài khoản' }));
    expect(fetchMock.mock.calls.some(([url, init]) => (init as RequestInit | undefined)?.method === 'DELETE' && String(url).endsWith('/users/u1'))).toBe(true);
  });
});

describe('AccountsPanel lock', () => {
  it('asks before locking an account and sends isActive false only after the confirmation', async () => {
    signInAs('admin');
    const fetchMock = routeFetch({ 'GET /users': { body: page([account]) }, 'PATCH /users/u1': { body: { ...account, isActive: false } } });
    render(<AccountsPanel />);

    await userEvent.click(await screen.findByRole('button', { name: /Khoá/ }));
    const patched = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH');
    expect(patched()).toHaveLength(0);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/không đăng nhập được/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Khoá tài khoản' }));
    await waitFor(() => expect(patched()).toHaveLength(1));
    expect(JSON.parse((patched()[0][1] as RequestInit).body as string)).toEqual({ isActive: false });
  });
});

describe('AdminMoviesPanel', () => {
  it('lists every movie with hearts, plays and Xu, filters by genre, then shows each episode', async () => {
    signInAs('admin');
    const fetchMock = routeFetch({
      'GET /platform-settings': { body: { episodeCoinPriceMin: 1, episodeCoinPriceMax: 50 } },
      'PATCH /admin/episodes/e2/coin-price': { body: {} },
      'GET /admin/films/genres': { body: [{ id: 'g1', name: 'Kinh dị', movieCount: 1 }, { id: 'g2', name: 'Cổ trang', movieCount: 2 }] },
      'GET /admin/films': {
        body: [
          {
            id: 'm1', title: 'Vùng dịch 704', posterUrl: null, status: 'COMPLETED', releaseYear: 2026, ageRating: 'T18',
            genres: [{ id: 'g1', name: 'Kinh dị' }], likeCount: 12, viewCount: 340, purchases: 9, coinsEarned: 27, refundedCoins: 0,
            episodes: [
              { id: 'e1', episodeNumber: 1, title: 'Tập 1', coinPrice: 0, status: 'PUBLISHED', views: 200, purchases: 0, coinsEarned: 0, refundedCoins: 0 },
              { id: 'e2', episodeNumber: 2, title: 'Tập 2', coinPrice: 3, isFreeForMember: false, status: 'PUBLISHED', views: 140, purchases: 9, coinsEarned: 27, refundedCoins: 0 },
            ],
          },
        ],
      },
    });
    render(<AdminMoviesPanel />);
    const link = await screen.findByRole('link', { name: 'Vùng dịch 704' });
    expect(link).toHaveAttribute('href', '/admin/projects/m1?tab=episodes');
    expect(screen.getAllByText('340').length).toBeGreaterThan(0);
    expect(screen.queryByRole('tab')).toBeNull();

    await userEvent.type(screen.getByLabelText('Tìm tên phim'), 'không có');
    expect(screen.getByText('Không có phim khớp bộ lọc.')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Tìm tên phim'));

    await userEvent.click(screen.getByRole('button', { name: /Xem từng tập của Vùng dịch 704/ }));
    expect(screen.getAllByText('Tập 2').length).toBeGreaterThan(0);
    expect(screen.getByText('3 Xu')).toBeInTheDocument();

    // The Admin reprices a released episode right there.
    const pricing = screen.getByRole('region', { name: 'Giá Xu từng tập' });
    const updates = within(pricing).getAllByRole('button', { name: 'Cập nhật giá Xu' });
    const inputs = within(pricing).getAllByLabelText(/Giá Xu/);
    await userEvent.clear(inputs[1]);
    await userEvent.type(inputs[1], '4');
    await userEvent.click(updates[1]);
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url, init]) => init?.method === 'PATCH' && String(url).endsWith('/admin/episodes/e2/coin-price')),
      ).toBe(true),
    );
  });
});

describe('AdminMoviesPanel genres', () => {
  it('lets the Admin delete a genre after confirming, then reloads the films', async () => {
    signInAs('admin');
    const fetchMock = routeFetch({
      'GET /genres': { body: page([{ id: 'g1', name: 'Kinh dị' }, { id: 'g2', name: 'Cổ trang' }]) },
      'GET /admin/films/genres': { body: [{ id: 'g1', name: 'Kinh dị', movieCount: 3 }] },
      'DELETE /genres/g1': { status: 204, body: null },
    });
    render(<AdminMoviesPanel />);
    const list = await screen.findByRole('list', { name: 'Danh sách thể loại' });
    await waitFor(() => expect(within(list).getByText('(3)')).toBeInTheDocument());

    await userEvent.click(within(list).getByRole('button', { name: 'Xoá thể loại Kinh dị' }));
    expect(screen.getByText('"Kinh dị" đang gắn với 3 phim trên nền tảng.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith('/genres/g1') && init?.method === 'DELETE')).toBe(true),
    );
    const filmLoads = () => fetchMock.mock.calls.filter(([url]) => new URL(String(url), 'http://x').pathname.endsWith('/admin/films')).length;
    await waitFor(() => expect(filmLoads()).toBeGreaterThan(1));
  });
});
