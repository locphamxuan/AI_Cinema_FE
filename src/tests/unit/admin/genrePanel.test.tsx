import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
});
