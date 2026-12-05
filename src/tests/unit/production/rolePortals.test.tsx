import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PERMISSION } from '@/lib/permissions';
import { AdminExecutivePortal } from '@/features/admin/components/AdminExecutivePortal';
import { ReviewerAuditWorkspace } from '@/features/reviewer/components/ReviewerAuditWorkspace';
import { ReviewerProjectQueuePage } from '@/features/reviewer/components/ReviewerProjectQueuePage';
import { filterQueue, toProjectCards, toQueueItems } from '@/features/reviewer/reviewQueue';
import { assignedProject, STUDIO } from '@/tests/support/projectContext';
import { fakeResponse } from '@/tests/support/fakeResponse';
import { routeFetch } from '@/tests/support/routeFetch';
import type { ProjectPipeline } from '@/services/pipelineService';
import { signInAs } from '@/tests/support/signIn';
import type { Episode, ProjectDetail } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const nav = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/manager',
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const pageOf = <T,>(data: T[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 50 } });
const episode = (status: Episode['status'], extra: Partial<Episode> = {}) =>
  ({ id: 'e1', episodeNumber: 1, title: 'Tập đầu', status, coinPrice: 5, finalConfirmedAt: null, updatedAt: '2026-11-05T00:00:00.000Z', ...extra }) as Episode;
const project = (overrides: Partial<ProjectDetail> = {}) => ({ ...assignedProject({ genres: [{ id: 'g1', name: 'Kinh dị' }], posterUrl: null }), ...overrides }) as ProjectDetail;
const withEpisodes = (...episodes: Episode[]) => project({ status: 'IN_PRODUCTION', seasons: [{ id: 's1', episodes }] as never });
/** A row of GET /projects/pipeline: a DRAFT project with no completed script, episode or open contract unless said otherwise. */
const row = (overrides: Partial<ProjectPipeline> = {}) => ({ ...project(), scriptCompletedAt: null, episodes: [], contract: null, ...overrides }) as unknown as ProjectPipeline;
const producing = (...episodes: Episode[]) => row({ status: 'IN_PRODUCTION', episodes });
/** Makes one path answer 500, leaving the other routes of a stubbed fetch as they are. */
const failingPath = (path: string, next: typeof fetch): typeof fetch =>
  (async (url: RequestInfo | URL, init?: RequestInit) =>
    new URL(String(url), 'http://x').pathname === `/api${path}` ? fakeResponse({ message: 'boom' }, 500) : next(url, init)) as typeof fetch;
const isPerProjectRead = (path: string) => /^\/projects\/(?!pipeline$)[^/]+(\/(script|contracts))?$/.test(path);

beforeEach(() => {
  localStorage.clear();
  nav.search = '';
});
afterEach(() => vi.unstubAllGlobals());

describe('review queue', () => {
  it('names an episode of a multi-season film by its season, never by its film-wide number', () => {
    const multi = row({
      status: 'IN_PRODUCTION',
      projectType: 'MULTI_SEASON',
      episodes: [episode('IN_REVIEW', { id: 'e10', episodeNumber: 10, title: 'Tập 10', seasonNumber: 3, seasonEpisodeNumber: 2 } as Partial<Episode>)],
    });
    const [item] = toQueueItems([multi]);
    expect(item.episodeLabel).toBe('Mùa 3 · Tập 2');
    const [series] = toQueueItems([producing(episode('IN_REVIEW', { seasonNumber: 1, seasonEpisodeNumber: 1 } as Partial<Episode>), episode('DRAFT', { id: 'e2' }))]);
    expect(series.episodeLabel).toBe('Tập 1 / 2');
  });

  it('turns films into work items and keeps an idle project reachable', () => {
    const items = toQueueItems([
      row({ id: 'a' }),
      producing(episode('IN_REVIEW'), episode('CHANGES_REQUESTED', { id: 'e2' }), episode('COMPLIANCE_PASSED', { id: 'e3', finalConfirmedAt: '2026-11-05T00:00:00.000Z' })),
      row({ id: 'idle' }),
    ]);
    expect(items.map((i) => i.stage)).toEqual(['PROJECT', 'MASTER_AUDIT', 'STUDIO_REVISING', 'FINAL_CONFIRMED', 'PROJECT']);
    expect(items[0].href).toBe('/manager/projects/a');
    expect(items[1].href).toBe('/manager?project=m1&episode=e1');
    expect(items[4].href).toBe('/manager/projects/idle');
    expect(filterQueue(items, 'revising', '').map((i) => i.id)).toEqual(['e2']);
    expect(filterQueue(items, 'all', 'lumen')).toHaveLength(5);
    expect(filterQueue(items, 'all', 'không có')).toHaveLength(0);
  });

  it('shows each project once on the grid, at its most urgent stage, still found by every filter (03/12/2026)', () => {
    const final = (id: string) => episode('COMPLIANCE_PASSED', { id, finalConfirmedAt: '2026-11-05T00:00:00.000Z' });
    const cards = toProjectCards(toQueueItems([producing(final('e2'), final('e3')), producing(episode('IN_REVIEW'), episode('CHANGES_REQUESTED', { id: 'e2' }))]));
    expect(cards).toHaveLength(1);
    const twoFinals = toProjectCards(toQueueItems([producing(final('e2'), final('e3'))]));
    expect(twoFinals).toHaveLength(1);
    expect(twoFinals[0]).toMatchObject({ stage: 'FINAL_CONFIRMED', episodeNumber: null, href: '/manager/projects/m1' });
    expect(twoFinals[0].stageLabel).toBe('Phim bản cuối chờ phát hành · 2 tập');
    const mixed = toProjectCards(toQueueItems([producing(episode('IN_REVIEW'), episode('CHANGES_REQUESTED', { id: 'e2' }))]));
    expect(mixed[0]).toMatchObject({ stage: 'MASTER_AUDIT', href: '/manager?project=m1&episode=e1' });
    expect(filterQueue(mixed, 'revising', '')).toHaveLength(1);
    expect(filterQueue(mixed, 'approved', '')).toHaveLength(0);
  });

  it('lists projects of the Content Manager without a project-level script review stage', async () => {
    signInAs('manager');
    routeFetch({ '/projects/pipeline': pageOf([row()]) });
    render(<ReviewerProjectQueuePage />);

    const link = await screen.findByRole('link', { name: 'Mở dự án' });
    expect(link).toHaveAttribute('href', '/manager/projects/m1');
    expect(screen.queryByRole('button', { name: /Kịch bản chờ duyệt/ })).not.toBeInTheDocument();
  });

  it('opens the filter the sidebar asked for', async () => {
    nav.search = 'filter=revising';
    signInAs('manager');
    routeFetch({ '/projects/pipeline': pageOf([row()]) });
    render(<ReviewerProjectQueuePage />);

    expect(await screen.findByText('Không có mục nào khớp bộ lọc.')).toBeInTheDocument();
  });

  it('lets a Content Manager create a project from the queue, and only one who may create', async () => {
    signInAs('manager');
    routeFetch({ '/projects/pipeline': pageOf([]) });
    const { unmount } = render(<ReviewerProjectQueuePage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Tạo dự án' }));
    expect(await screen.findByRole('dialog', { name: /Tạo dự án phim/ })).toBeInTheDocument();
    unmount();

    signInAs('manager', [PERMISSION.PROJECT_MANAGE]);
    render(<ReviewerProjectQueuePage />);
    expect(await screen.findByRole('heading', { name: /Xin chào/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tạo dự án' })).not.toBeInTheDocument();
  });
});

describe('ReviewerAuditWorkspace', () => {
  it('says so when no film waits, with the way to the queue', async () => {
    signInAs('manager');
    routeFetch({ '/projects/pipeline': pageOf([]) });
    render(<ReviewerAuditWorkspace />);

    expect(await screen.findByText('Chưa có bản phim nào chờ duyệt')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem hàng đợi dự án' })).toHaveAttribute('href', '/manager/projects');
  });

  it('opens the film with its episode script, the Final Film action and publishing held until it is confirmed', async () => {
    nav.search = 'project=m1&episode=e1';
    signInAs('manager');
    routeFetch({
      '/projects/pipeline': pageOf([]),
      '/projects/m1': withEpisodes(episode('COMPLIANCE_PASSED', { script: 'CẢNH MỞ ĐẦU' })),
      '/episodes/e1/media': [],
      '/episodes/e1/publications': [],
      '/platform-settings': { episodeCoinPriceMin: 1, episodeCoinPriceMax: 50 },
    });
    render(<ReviewerAuditWorkspace />);

    expect(await screen.findByText('CẢNH MỞ ĐẦU')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Xác nhận Phim bản cuối' })).toBeEnabled();
    // The Content Manager in charge also publishes, but only a confirmed Final Film.
    expect(await screen.findByRole('button', { name: 'Phát hành ngay' })).toBeDisabled();
  });
});

describe('AdminExecutivePortal (oversight)', () => {
  const round = { id: 'c1', status: 'STUDIO_SIGNED', round: 1, costVnd: 150_000_000, terms: 'Giao đúng hạn', studioSignedAt: '2026-11-04T00:00:00.000Z', studio: { id: STUDIO.id, name: 'Lumen Studio' } };
  const awaitingSignature = row({ scriptCompletedAt: '2026-12-01T00:00:00.000Z', contract: round as never });
  const portal = (rows: ProjectPipeline[]) => routeFetch({ '/projects': pageOf([]), '/projects/pipeline': pageOf(rows) });

  it('follows the contract the studio signed read-only, with a link to it and no way to sign', async () => {
    signInAs('admin');
    portal([awaitingSignature]);
    render(<AdminExecutivePortal />);

    expect(await screen.findByText(/chờ Quản lý nội dung phụ trách ký hoặc đề xuất giá khác/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem hợp đồng' })).toHaveAttribute('href', '/admin/projects/m1?tab=contract');
    expect(screen.queryByRole('button', { name: /Xem báo giá/ })).not.toBeInTheDocument();
  });

  it('lists a confirmed Final Film and a project still preparing its scripts, without publishing anything', async () => {
    signInAs('admin');
    const ready = { ...producing(episode('COMPLIANCE_PASSED', { finalConfirmedAt: '2026-11-05T00:00:00.000Z' })), id: 'm2' };
    const calls = portal([row(), ready]);
    render(<AdminExecutivePortal />);

    expect(await screen.findByRole('link', { name: 'Mở mùa & tập: Mưa Sài Gòn' })).toHaveAttribute('href', '/admin/projects/m1?tab=episodes');
    expect(screen.getByRole('link', { name: 'Xem phim bản cuối' })).toHaveAttribute('href', '/admin/projects/m2/episodes/e1');
    expect(screen.queryByRole('button', { name: /Phát hành ngay/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo dự án/ })).not.toBeInTheDocument();
    expect(calls.filter((c) => c.path === '/projects/pipeline')).toHaveLength(1);
    expect(calls.filter((c) => isPerProjectRead(c.path))).toEqual([]);
  });

  it('leaves out a contract the studio has not signed yet', async () => {
    signInAs('admin');
    portal([row({ scriptCompletedAt: '2026-12-01T00:00:00.000Z', contract: { ...round, status: 'SENT' } as never })]);
    render(<AdminExecutivePortal />);

    expect(await screen.findByText('Không có hợp đồng nào chờ Quản lý nội dung ký.')).toBeInTheDocument();
  });

  it('shows why the portal could not load', async () => {
    signInAs('admin');
    portal([]);
    vi.mocked(fetch).mockImplementation(failingPath('/projects/pipeline', vi.mocked(fetch).getMockImplementation()!));
    render(<AdminExecutivePortal />);

    expect(await screen.findByRole('button', { name: /Thử lại/ })).toBeInTheDocument();
    expect(screen.queryByText('Không có hợp đồng nào chờ Quản lý nội dung ký.')).not.toBeInTheDocument();
  });
});
