import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectDetailPage } from '@/features/production/components/project/ProjectDetailPage';
import { formatMisfit, structureAction } from '@/lib/projectFormat';
import { signInAs } from '@/tests/support/signIn';
import { fakeResponse } from '@/tests/support/fakeResponse';
import { project, routeFetch } from '@/tests/support/productionProject';
import { useAppStore } from '@/store/useAppStore';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/manager/projects/m1',
  useParams: () => ({ projectId: 'm1' }),
  useSearchParams: () => new URLSearchParams('tab=episodes'),
}));

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ isAuthenticated: false, user: null });
  signInAs('manager');
});
afterEach(() => vi.unstubAllGlobals());

const one = project().seasons[0];
const seasons = (count: number) => Array.from({ length: count }, (_, i) => ({ ...one, id: `s${i + 1}`, seasonNumber: i + 1 }));

describe('structure of a project by its film format (owner, 04/12/2026)', () => {
  it('adds seasons to a film of several seasons, episodes to a series, the single episode of a feature film', () => {
    expect(structureAction('MULTI_SEASON', [])).toEqual({ kind: 'season', label: 'Thêm mùa', full: false });
    expect(structureAction('EPISODIC_SERIES', seasons(1))).toEqual({ kind: 'episode', label: 'Thêm tập', full: false });
    expect(structureAction('FEATURE_FILM', [])).toEqual({ kind: 'episode', label: 'Thêm tập phim', full: false });
    expect(structureAction('FEATURE_FILM', seasons(1)).full).toBe(true);
  });

  it('names what does not fit a new format', () => {
    expect(formatMisfit('EPISODIC_SERIES', seasons(2))).toMatch(/2 mùa/);
    expect(formatMisfit('FEATURE_FILM', [{ episodes: [1, 2] }])).toMatch(/2 tập/);
    expect(formatMisfit('MULTI_SEASON', seasons(2))).toBeNull();
  });

  it('offers a feature film with nothing planned "Thêm tập phim", never "Thêm mùa"', async () => {
    routeFetch({ '/projects/m1': project({ projectType: 'FEATURE_FILM', seasons: [] }) });
    render(<ProjectDetailPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm tập phim' }));
    expect(screen.queryByRole('button', { name: 'Thêm mùa' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Thêm tập phim' })).toBeInTheDocument();
  });

  it('offers a series "Thêm tập" for as many episodes as it needs', async () => {
    routeFetch({ '/projects/m1': project({ projectType: 'EPISODIC_SERIES' }) });
    render(<ProjectDetailPage />);
    expect(await screen.findByRole('region', { name: 'Danh sách tập' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Thêm tập' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Thêm mùa' })).not.toBeInTheDocument();
  });

  it('offers "Thêm mùa" to a film of several seasons', async () => {
    routeFetch({ '/projects/m1': project() });
    render(<ProjectDetailPage />);
    expect(await screen.findByRole('button', { name: 'Thêm mùa' })).toBeInTheDocument();
  });

  /** Answers the project with `detail`, other paths with an empty list, and keeps every PATCH body. */
  function stubProject(detail: ReturnType<typeof project>) {
    const patches: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'PATCH') patches.push(JSON.parse(String(init.body)));
        const path = new URL(url, 'http://x').pathname.replace(/^\/api/, '');
        return fakeResponse(path === '/projects/m1' ? detail : []);
      }),
    );
    return patches;
  }

  it('refuses a format the planned seasons do not fit, with the reason', async () => {
    const patches = stubProject(project({ seasons: seasons(2) }));
    render(<ProjectDetailPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa cấu trúc dự án' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Loại phim' }), 'EPISODIC_SERIES');
    expect(screen.getByRole('alert')).toHaveTextContent('Dự án đang có 2 mùa');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    expect(patches).toEqual([]);
  });

  it('sends the new format once the planned structure fits it', async () => {
    const patches = stubProject(project());
    render(<ProjectDetailPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa cấu trúc dự án' }));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Loại phim' }), 'FEATURE_FILM');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(patches).toEqual([{ projectType: 'FEATURE_FILM' }]));
  });
});
