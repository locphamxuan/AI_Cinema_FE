import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProjectDetailPage } from '@/features/production/components/project/ProjectDetailPage';
import { signInAs } from '@/tests/support/signIn';
import { useAppStore } from '@/store/useAppStore';
import { project } from '@/tests/support/productionProject';
import { routeFetch } from '@/tests/support/routeFetch';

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

describe('Episode structure edits (owner, 04/12/2026)', () => {
  it('deletes an episode added by mistake after a confirmation', async () => {
    const calls = routeFetch({ '/projects/m1': project(), '/episodes/e1': null });
    render(<ProjectDetailPage />);

    const season = await screen.findByRole('region', { name: 'Mùa 1' });
    await userEvent.click(within(season).getByRole('button', { name: 'Xoá tập 1' }));
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá tập' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/episodes/e1')).toBe(true));
  });

  it('offers no delete once the script is completed', async () => {
    routeFetch({ '/projects/m1': project({ scriptCompletedAt: '2026-12-01T00:00:00.000Z' }) });
    render(<ProjectDetailPage />);
    const season = await screen.findByRole('region', { name: 'Mùa 1' });
    expect(within(season).queryByRole('button', { name: 'Xoá tập 1' })).not.toBeInTheDocument();
  });

  it('asks the release day with the first episode of a series, and drops the old note', async () => {
    const calls = routeFetch({ '/projects/m1': project({ projectType: 'EPISODIC_SERIES', seasons: [] }), '/projects/m1/seasons': { id: 's1', episodes: [{ id: 'e9' }] } });
    render(<ProjectDetailPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Thêm tập' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).not.toHaveTextContent('Tập mới đứng cuối danh sách');
    await userEvent.type(within(dialog).getAllByRole('textbox')[0], 'Tập mở màn');
    const [deadline] = within(dialog).getAllByDisplayValue('').filter((el) => el.getAttribute('type') === 'date');
    await userEvent.type(deadline, '2099-01-10');
    await userEvent.type(within(dialog).getByLabelText('Phát hành vào ngày'), '2099-02-01');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm tập' }));

    await waitFor(() => {
      const sent = calls.find((c) => c.method === 'POST' && c.path === '/projects/m1/seasons');
      expect(JSON.parse(sent!.body as string)).toMatchObject({ releaseStartDate: '2099-02-01' });
    });
  });
});

describe('Cost tab after signing (owner, 04/12/2026)', () => {
  it('shows "Chi phí sản xuất" before the contract is signed and hides it after', async () => {
    routeFetch({ '/projects/m1': project({ handedOffAt: null }) });
    const { unmount } = render(<ProjectDetailPage />);
    expect(await screen.findByRole('tab', { name: 'Chi phí sản xuất' })).toBeInTheDocument();
    unmount();

    routeFetch({ '/projects/m1': project({ handedOffAt: '2026-12-02T00:00:00.000Z', status: 'IN_PRODUCTION' }) });
    render(<ProjectDetailPage />);
    expect(await screen.findByRole('tab', { name: 'Hợp đồng' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Chi phí sản xuất' })).not.toBeInTheDocument();
  });
});
