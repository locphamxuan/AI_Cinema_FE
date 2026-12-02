import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectDetailPage } from '@/features/production/components/project/ProjectDetailPage';
import { signInAs } from '@/tests/support/signIn';
import { PERMISSION } from '@/lib/permissions';
import { useAppStore } from '@/store/useAppStore';
import type { ProjectDetail } from '@/types/production';
import { fakeResponse } from '@/tests/support/fakeResponse';

const nav = vi.hoisted(() => ({ pathname: '/manager/projects', params: {} as Record<string, string>, search: '' }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => nav.pathname,
  useParams: () => nav.params,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const person = (id: string, fullName: string) => ({ id, fullName, email: `${id}@x.vn` });

function project(overrides: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: 'm1',
    projectType: 'MULTI_SEASON',
    title: 'Mưa Sài Gòn',
    ideaDescription: 'Một câu chuyện tình cảm giữa mùa mưa Sài Gòn.',
    synopsis: null,
    ageRating: null,
    releaseYear: null,
    status: 'DRAFT',
    posterUrl: null,
    managerId: 'manager-id',
    manager: person('manager-id', 'Manager Một'),
    studio: null,
    cancelReason: null,
    handedOffAt: null,
    completedAt: null,
    cancelledAt: null,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    genres: [{ id: 'g1', name: 'Tình cảm' }],
    seasons: [
      {
        id: 's1',
        seasonNumber: 1,
        title: 'Mùa 1',
        status: 'DRAFT',
        releaseStartDate: '2027-01-01T00:00:00.000Z',
        episodes: [
          {
            id: 'e1',
            movieId: 'm1',
            seasonId: 's1',
            episodeNumber: 1,
            title: 'Cơn mưa đầu',
            script: null,
            thumbnailUrl: null,
            status: 'DRAFT',
            targetDurationSeconds: 1200,
            deliveryDeadline: '2026-12-31T00:00:00.000Z',
            dueDate: null,
            approvedMediaAssetId: null,
            coinPrice: null,
            finalConfirmedAt: null,
            finalConfirmedById: null,
            finalRejectionNote: null,
            revisionStartedAt: null,
            createdAt: '2026-10-01T00:00:00.000Z',
            updatedAt: '2026-10-01T00:00:00.000Z',
            mediaAssets: [],
          },
        ],
      },
    ],
    ideaFiles: [],
    studioHandoffs: [],
    cost: { budgetVnd: 100_000_000, committedVnd: 0, remainingVnd: 100_000_000 },
    revision: { episodeCount: 0, bySeason: [] },
    ...overrides,
  };
}

/** Answers each API path with the given body; anything else is an empty list. */
function routeFetch(routes: Record<string, unknown>) {
  const calls: { path: string; search: URLSearchParams }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const parsed = new URL(url, 'http://x');
      const path = parsed.pathname.replace(/^\/api/, '');
      calls.push({ path, search: parsed.searchParams });
      const body = path in routes ? routes[path] : [];
      return fakeResponse(body);
    }),
  );
  return calls;
}

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ isAuthenticated: false, user: null });
});
afterEach(() => vi.unstubAllGlobals());

describe('ProjectDetailPage', () => {
  const open = (search = '') => {
    nav.pathname = '/manager/projects/m1';
    nav.params = { projectId: 'm1' };
    nav.search = search;
  };

  it('hides Studio and Cost from an account that may neither manage nor oversee, but lists the contract rounds (W47)', async () => {
    open('tab=studio');
    signInAs('manager', [PERMISSION.MEDIA_INGEST]);
    routeFetch({ '/projects/m1': project(), '/projects/m1/idea-files': [], '/projects/m1/notes': [] });
    render(<ProjectDetailPage />);

    await screen.findByRole('tab', { name: 'Mùa & tập phim' });
    expect(screen.queryByRole('tab', { name: 'Hãng phim' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Chi phí sản xuất' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Hợp đồng' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tổng quan & Ý tưởng' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows Studio, Cost and the Contract tab to the Content Manager in charge', async () => {
    open('tab=studio');
    signInAs('manager');
    routeFetch({ '/projects/m1': project(), '/projects/m1/handoffs': [] });
    render(<ProjectDetailPage />);

    expect(await screen.findByText(/Hợp đồng ký đủ hai bên thì hệ thống tự động giao việc cho Hãng phim/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bàn giao cho Hãng phim/ })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Chi phí sản xuất' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Hợp đồng' })).toBeInTheDocument();
    const tiers = screen.getByLabelText('Trạng thái dự án, mùa và tập');
    expect(tiers).toHaveTextContent('Dự án');
    // A multi-season film names every season "Mùa N", even one with a single episode.
    expect(tiers).toHaveTextContent('Mùa 1');
  });

  it('shows the season release day and, per episode, prices and the studio deadline, with no Creator column', async () => {
    open('tab=episodes');
    signInAs('manager');
    routeFetch({ '/projects/m1': project() });
    render(<ProjectDetailPage />);

    const season = await screen.findByRole('region', { name: 'Mùa 1' });
    expect(season).toHaveTextContent('Phát hành vào 01/01/2027');
    expect(season).not.toHaveTextContent('Token');
    expect(within(season).queryByRole('columnheader', { name: 'Creator phụ trách' })).not.toBeInTheDocument();
    expect(within(season).getByRole('columnheader', { name: 'Giá Xu' })).toBeInTheDocument();
    expect(within(season).getByRole('columnheader', { name: 'Hạn Hãng phim phải giao' })).toBeInTheDocument();
    expect(within(season).queryByRole('columnheader', { name: 'Thời hạn' })).not.toBeInTheDocument();
    expect(within(season).getByText('31/12/2026')).toBeInTheDocument();
  });

  it('offers no extra season or episode for a feature film, and seasons only for a multi-season film', async () => {
    open('tab=episodes');
    signInAs('manager');
    routeFetch({ '/projects/m1': project({ projectType: 'FEATURE_FILM' }) });
    render(<ProjectDetailPage />);
    const film = await screen.findByRole('region', { name: 'Phim trọn bộ' });
    expect(screen.queryByRole('button', { name: 'Thêm mùa' })).not.toBeInTheDocument();
    expect(within(film).queryByRole('button', { name: 'Thêm tập' })).not.toBeInTheDocument();
  });

  it('locks season and episode editing after the script contract has been sent', async () => {
    open('tab=episodes');
    signInAs('manager');
    routeFetch({ '/projects/m1': project({ scriptCompletedAt: '2026-12-01T00:00:00.000Z' }) });
    render(<ProjectDetailPage />);

    expect(await screen.findByText(/Kịch bản đã hoàn tất và hợp đồng mẫu đã gửi/)).toBeInTheDocument();
    const season = screen.getByRole('region', { name: 'Mùa 1' });
    expect(screen.queryByRole('button', { name: 'Thêm mùa' })).not.toBeInTheDocument();
    expect(within(season).queryByRole('button', { name: 'Sửa mùa 1' })).not.toBeInTheDocument();
    expect(within(season).queryByRole('button', { name: 'Thêm tập' })).not.toBeInTheDocument();
    expect(within(season).queryByRole('button', { name: 'Sửa tập 1' })).not.toBeInTheDocument();
  });

  it('lets the Admin reassign the Content Manager and cancel before publish, but not edit directly (BR-55)', async () => {
    open();
    signInAs('admin');
    routeFetch({ '/projects/m1': project() });
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.getAllByText('Manager Một').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Huỷ dự án/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đổi Quản lý nội dung' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();

    expect(screen.getByRole('tab', { name: 'Hãng phim' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Chi phí sản xuất' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Hợp đồng' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Đề xuất/ })).not.toBeInTheDocument();
  });

  it('lets the Content Manager in charge edit and cancel the project, but not hand it to another manager', async () => {
    open();
    signInAs('manager');
    routeFetch({ '/projects/m1': project() });
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ dự án/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đổi Quản lý nội dung' })).not.toBeInTheDocument();
  });

  it('gives a Content Manager who does not own the project no action on it', async () => {
    open();
    signInAs('manager');
    routeFetch({ '/projects/m1': project({ managerId: 'other-manager' }) });
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Huỷ dự án/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đổi Quản lý nội dung' })).not.toBeInTheDocument();
  });

  it('stops a project that already has a published episode, with the reason', async () => {
    open();
    signInAs('manager');
    const base = project({ status: 'IN_PRODUCTION' });
    const published = project({
      status: 'IN_PRODUCTION',
      seasons: [{ ...base.seasons[0], episodes: [{ ...base.seasons[0].episodes[0], status: 'PUBLISHED' }] }],
    });
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url, 'http://x').pathname.replace(/^\/api/, '');
      if (init?.method === 'POST' && path === '/projects/m1/stop') return fakeResponse(null, 204);
      return fakeResponse(path === '/projects/m1' ? published : []);
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.queryByRole('button', { name: /Huỷ dự án/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dừng dự án' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Lý do dừng'), 'Hãng phim rút lui');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Dừng dự án' }));
    await waitFor(() => {
      const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
      expect(JSON.parse(String(post?.[1]?.body))).toEqual({ reason: 'Hãng phim rút lui' });
    });
  });

  it('shows why a stopped project stopped and offers no action on it', async () => {
    open();
    signInAs('admin');
    routeFetch({ '/projects/m1': project({ status: 'STOPPED', stopReason: 'Hãng phim rút lui', stoppedAt: '2026-11-30T00:00:00.000Z' }) });
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.getByText('Dự án đã dừng')).toBeInTheDocument();
    expect(screen.getByText(/Hãng phim rút lui/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Huỷ dự án|Dừng dự án/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đổi Quản lý nội dung' })).not.toBeInTheDocument();
  });

  it('shows a fully taken-down movie as Đã gỡ and lets the Admin delete it', async () => {
    open();
    signInAs('admin');
    const removed = project({ status: 'REMOVED' });
    removed.seasons[0].episodes[0].status = 'UNPUBLISHED';
    routeFetch({ '/projects/m1': removed });
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.getAllByText('Đã gỡ').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Xoá vĩnh viễn' })).toBeInTheDocument();
  });

  it('offers no delete while an episode is still on the platform', async () => {
    open();
    signInAs('admin');
    const live = project({ status: 'STOPPED', stopReason: 'Hãng phim rút lui', stoppedAt: '2026-11-30T00:00:00.000Z' });
    live.seasons[0].episodes[0].status = 'PUBLISHED';
    routeFetch({ '/projects/m1': live });
    render(<ProjectDetailPage />);

    await screen.findByRole('heading', { name: 'Mưa Sài Gòn' });
    expect(screen.queryByRole('button', { name: 'Xoá vĩnh viễn' })).not.toBeInTheDocument();
  });
});
