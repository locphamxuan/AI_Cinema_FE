import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReleaseAllPanel } from '@/features/production/components/project/ReleaseAllPanel';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import type { Episode, ProjectDetail } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const ep = (id: string, extra: Partial<Episode> = {}) =>
  ({ id, episodeNumber: 1, status: 'COMPLIANCE_PASSED', finalConfirmedAt: '2026-12-05T00:00:00.000Z', coinPrice: 5, ...extra }) as Episode;

const project = (episodes: Episode[]) =>
  assignedProject({
    managerId: 'manager-id',
    status: 'IN_PRODUCTION',
    seasons: [{ id: 's1', seasonNumber: 1, title: null, episodes }] as never,
  } as Partial<ProjectDetail>);

beforeEach(() => {
  localStorage.clear();
  signInAs('manager');
});
afterEach(() => vi.unstubAllGlobals());


describe('ReleaseAllPanel', () => {
  it('releases every confirmed Final Film at once, then reloads the project', async () => {
    const calls = routeFetch({ '/projects/m1/publications': { released: [1, 2] } });
    const reload = vi.fn(async () => undefined);
    render(withProject(project([ep('e1'), ep('e2', { status: 'PUBLISHED' }), ep('e3', { coinPrice: 0, isFreeForMember: true })]), <ReleaseAllPanel />, reload));

    expect(screen.getByText(/2 tập là Phim bản cuối chờ phát hành/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Phát hành tất cả' }));
    const dialogButtons = screen.getAllByRole('button', { name: 'Phát hành tất cả' });
    await userEvent.click(dialogButtons[dialogButtons.length - 1]);

    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/projects/m1/publications')).toBe(true));
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it('stays hidden while an episode of the project is not finished', () => {
    routeFetch({});
    render(withProject(project([ep('e1'), ep('e2', { status: 'IN_REVIEW', finalConfirmedAt: null })]), <ReleaseAllPanel />));
    expect(screen.queryByRole('button', { name: 'Phát hành tất cả' })).toBeNull();
  });

  it('stays hidden until a Final Film is confirmed', () => {
    routeFetch({});
    render(withProject(project([ep('e1', { finalConfirmedAt: null })]), <ReleaseAllPanel />));
    expect(screen.queryByRole('button', { name: 'Phát hành tất cả' })).toBeNull();
  });

  it('waits for a price on every episode before it can release them all', () => {
    routeFetch({});
    render(withProject(project([ep('e1'), ep('e2', { coinPrice: null })]), <ReleaseAllPanel />));
    expect(screen.getByRole('button', { name: 'Phát hành tất cả' })).toBeDisabled();
    expect(screen.getByText(/Còn 1 tập chưa đặt giá Xu/)).toBeInTheDocument();
  });
});
