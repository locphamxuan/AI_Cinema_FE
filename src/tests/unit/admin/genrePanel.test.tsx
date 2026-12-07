import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GenrePanel } from '@/features/admin/components/GenrePanel';
import { signInAs } from '@/tests/support/signIn';
import { useAppStore } from '@/store/useAppStore';
import { fakeResponse } from '@/tests/support/fakeResponse';

const page = (data: unknown[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 100 } });

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ isAuthenticated: false, user: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('GenrePanel', () => {
  it('lists the genres, filters them by name and adds a new one', async () => {
    signInAs('admin');
    const genres = [{ id: 'g1', name: 'Hành động' }, { id: 'g2', name: 'Tình cảm' }];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url, 'http://x').pathname.replace(/^\/api/, '');
      if (init?.method === 'POST' && path === '/genres') return fakeResponse({ id: 'g3', name: 'Kinh dị' }, 201);
      const search = new URL(url, 'http://x').searchParams.get('search')?.toLowerCase() ?? '';
      return fakeResponse(page(genres.filter((g) => g.name.toLowerCase().includes(search))), 200);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<GenrePanel />);

    expect(await screen.findByText('Hành động')).toBeInTheDocument();
    expect(screen.getByText('Tình cảm')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Tìm thể loại'), 'tình');
    await waitFor(() => expect(screen.queryByText('Hành động')).not.toBeInTheDocument());
    // The search goes to the API, which pages the catalog.
    const searched = fetchMock.mock.calls.map(([url]) => new URL(url, 'http://x').searchParams).find((q) => q.get('search') === 'tình');
    expect(searched?.get('page')).toBe('1');
    expect(searched?.get('limit')).toBe('20');
    expect(screen.getByText('Tình cảm')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Thêm' })).toBeDisabled();
    await user.type(screen.getByLabelText('Tên thể loại mới'), '  Kinh dị ');
    await user.click(screen.getByRole('button', { name: 'Thêm' }));
    await waitFor(() => {
      const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
      expect(post).toBeTruthy();
      expect(JSON.parse(String(post?.[1]?.body))).toEqual({ name: 'Kinh dị' });
    });
  });

  it('archives a genre films carry, offers no delete for it, and deletes an unused one', async () => {
    signInAs('admin');
    const genres = [
      { id: 'g1', name: 'Hành động', movieCount: 3, archivedAt: null },
      { id: 'g2', name: 'Cũ', movieCount: 0, archivedAt: '2026-12-07T00:00:00Z' },
    ];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url, 'http://x').pathname.replace(/^\/api/, '');
      if (init?.method === 'POST' || init?.method === 'DELETE') return fakeResponse(null, 200);
      expect(path).toBe('/genres');
      return fakeResponse(page(genres), 200);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<GenrePanel />);

    const used = (await screen.findByText('Hành động')).closest('li') as HTMLElement;
    expect(new URL(fetchMock.mock.calls[0][0], 'http://x').searchParams.get('status')).toBe('all');
    expect(within(used).getByRole('button', { name: 'Xoá' })).toBeDisabled();
    await user.click(within(used).getByRole('button', { name: 'Ngừng dùng' }));
    expect(screen.getByText('"Hành động" đang gắn với 3 phim.')).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ngừng dùng' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url, i]) => String(url).endsWith('/genres/g1/archive') && i?.method === 'POST')).toBe(true),
    );

    const unused = screen.getByText('Cũ').closest('li') as HTMLElement;
    await user.click(within(unused).getByRole('button', { name: 'Khôi phục' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/genres/g2/restore'))).toBe(true));
    await user.click(within(unused).getByRole('button', { name: 'Xoá' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xoá' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url, i]) => String(url).endsWith('/genres/g2') && i?.method === 'DELETE')).toBe(true),
    );
  });

  it('renames a genre and sends the trimmed name and description', async () => {
    signInAs('admin');
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') return fakeResponse({ id: 'g1', name: 'Tâm lý' }, 200);
      return fakeResponse(page([{ id: 'g1', name: 'Tâm lí', description: 'cũ', movieCount: 2, archivedAt: null }]), 200);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<GenrePanel />);

    const row = (await screen.findByText('Tâm lí')).closest('li') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = screen.getByRole('dialog');
    const name = within(dialog).getByLabelText('Tên thể loại');
    expect(name).toHaveValue('Tâm lí');
    await user.clear(name);
    await user.type(name, ' Tâm lý ');
    await user.clear(within(dialog).getByLabelText('Mô tả thể loại'));
    await user.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => {
      const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH');
      expect(String(patch?.[0])).toMatch(/\/genres\/g1$/);
      expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ name: 'Tâm lý', description: '' });
    });
  });

  it('merges a genre into one picked from a searchable list inside the dialog', async () => {
    signInAs('admin');
    const genres = [
      { id: 'g1', name: 'Tâm lí', movieCount: 2, archivedAt: null },
      { id: 'g2', name: 'Tâm lý', movieCount: 5, archivedAt: null },
      { id: 'g3', name: 'Hài', movieCount: 1, archivedAt: null },
    ];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') return fakeResponse(null, 204);
      const search = new URL(url, 'http://x').searchParams.get('search')?.toLowerCase() ?? '';
      return fakeResponse(page(genres.filter((g) => g.name.toLowerCase().includes(search))), 200);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<GenrePanel />);

    const row = (await screen.findByText('Tâm lí')).closest('li') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Gộp' }));
    const dialog = screen.getByRole('dialog');
    const targets = within(dialog).getByRole('radiogroup', { name: 'Thể loại đích' });
    // The source is not offered as its own target.
    await waitFor(() => expect(within(targets).getAllByRole('radio')).toHaveLength(2));
    expect(within(dialog).getByRole('button', { name: 'Gộp' })).toBeDisabled();

    await user.type(within(dialog).getByLabelText('Tìm thể loại đích'), 'tâm');
    await waitFor(() => expect(within(targets).getAllByRole('radio')).toHaveLength(1));
    await user.click(within(targets).getByRole('radio', { name: /Tâm lý/ }));
    expect(within(dialog).getByText(/2 phim và sở thích của thành viên chuyển sang/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Gộp' }));

    await waitFor(() => {
      const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST');
      expect(String(post?.[0])).toMatch(/\/genres\/g1\/merge$/);
      expect(JSON.parse(String(post?.[1]?.body))).toEqual({ targetId: 'g2' });
    });
  });
});
