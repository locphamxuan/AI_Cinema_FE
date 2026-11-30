import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { FinalScriptReview } from '@/features/production/components/project/FinalScriptReview';
import { ScriptTab } from '@/features/production/components/project/ScriptTab';
import { STUDIO, assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import type { ProjectScript } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const scriptIn = (status: ProjectScript['status'] = 'REVIEWER_APPROVED'): ProjectScript => ({
  projectId: 'm1',
  status,
  currentVersion: 1,
  finalizedAt: null,
  versions: [{ id: 'v1', version: 1, content: 'CẢNH 1', note: null, createdAt: '2026-11-01T00:00:00.000Z', submittedBy: { id: 'manager-id', fullName: 'Manager Một' } }],
  reviews: [],
});

/** Every studio of these tests can sign in to Studio Web, so the contract may go out. */
const LOGINS = Object.fromEntries(
  [STUDIO.id, 'st2'].map((id) => [`/studios/${id}/accounts`, [{ id: `login-${id}`, isActive: true }]]),
);
const bodyOf = (calls: ReturnType<typeof routeFetch>) =>
  JSON.parse(calls.find((c) => c.path === '/projects/m1/script/final-review')!.body as string);

beforeEach(() => {
  localStorage.clear();
  vi.mocked(toast.error).mockClear();
  signInAs('manager');
});
afterEach(() => vi.unstubAllGlobals());

describe('FinalScriptReview', () => {
  it('warns that the studio has no Studio Web login and checks again once accounts were opened', async () => {
    const calls = routeFetch({ [`/studios/${STUDIO.id}/accounts`]: [] });
    render(withProject(assignedProject(), <FinalScriptReview onDecided={vi.fn()} />));
    expect(await screen.findByRole('alert')).toHaveTextContent('chưa có tài khoản đăng nhập Studio Web');
    await userEvent.click(screen.getByRole('button', { name: /Tạo tài khoản đăng nhập/ }));
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(calls.filter((c) => c.path === `/studios/${STUDIO.id}/accounts`).length).toBeGreaterThan(1));
  });

  it('sends the script back for changes with the reason of the Content Manager', async () => {
    const calls = routeFetch({ ...LOGINS, '/projects/m1/script/final-review': scriptIn('REVISION_REQUESTED') });
    const onDecided = vi.fn();
    render(withProject(assignedProject(), <FinalScriptReview onDecided={onDecided} />));

    await userEvent.click(screen.getByRole('button', { name: 'Yêu cầu sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'Kết phim quá vội');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi yêu cầu sửa' }));

    await waitFor(() => expect(onDecided).toHaveBeenCalledWith(expect.objectContaining({ status: 'REVISION_REQUESTED' })));
    expect(bodyOf(calls)).toEqual({ approve: false, comment: 'Kết phim quá vội' });
  });

  it('approves for the studio of the project with the platform terms when none are typed', async () => {
    const calls = routeFetch({ ...LOGINS, '/projects/m1/script/final-review': scriptIn('FINAL') });
    const onDecided = vi.fn();
    render(withProject(assignedProject(), <FinalScriptReview onDecided={onDecided} />));

    expect(screen.getByText('Lumen Studio')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Đồng ý Kịch bản bản cuối' }));

    await waitFor(() => expect(onDecided).toHaveBeenCalled());
    expect(bodyOf(calls)).toEqual({ approve: true });
  });

  it('cannot approve while an episode has no delivery deadline, and says which one', () => {
    routeFetch({ ...LOGINS });
    const project = assignedProject({
      seasons: [
        {
          id: 's1',
          episodes: [
            { id: 'e1', episodeNumber: 1, title: 'Một', deliveryDeadline: '2027-01-01T00:00:00.000Z' },
            { id: 'e2', episodeNumber: 2, title: 'Hai', deliveryDeadline: null },
          ],
        },
      ] as never,
    });
    render(withProject(project, <FinalScriptReview onDecided={vi.fn()} />));

    expect(screen.getByRole('status')).toHaveTextContent('tập 2 chưa có hạn giao Studio');
    expect(screen.getByRole('button', { name: 'Đồng ý Kịch bản bản cuối' })).toBeDisabled();
  });

  it('cannot approve before any episode was planned', () => {
    routeFetch({ ...LOGINS });
    render(withProject(assignedProject({ seasons: [] }), <FinalScriptReview onDecided={vi.fn()} />));
    expect(screen.getByRole('status')).toHaveTextContent('Dự án chưa có tập nào');
  });

  it('needs a studio picked when the project has none', async () => {
    routeFetch({ ...LOGINS, '/studios': [{ id: 'st2', name: 'Nova Studio' }] });
    render(withProject(assignedProject({ studio: null }), <FinalScriptReview onDecided={vi.fn()} />));

    const approve = screen.getByRole('button', { name: 'Đồng ý Kịch bản bản cuối' });
    expect(approve).toBeDisabled();
    await screen.findByRole('option', { name: 'Nova Studio' });
    await userEvent.selectOptions(screen.getByLabelText('Studio nhận hợp đồng'), 'st2');
    expect(approve).toBeEnabled();
  });

  it('shows the refusal of the API and decides nothing', async () => {
    routeFetch({ ...LOGINS, '/projects/m1/script/final-review': failWith(409, 'The script is SUBMITTED (expected REVIEWER_APPROVED)') });
    const onDecided = vi.fn();
    render(withProject(assignedProject(), <FinalScriptReview onDecided={onDecided} />));

    await userEvent.click(screen.getByRole('button', { name: 'Đồng ý Kịch bản bản cuối' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thực hiện được', 'Kịch bản đang ở trạng thái Đã lưu (cần Đã kiểm tra). Màn hình đã được tải lại.'));
    expect(onDecided).not.toHaveBeenCalled();
  });
});

describe('ScriptTab gating of the Final Script decision', () => {
  it('is offered to the Content Manager in charge once the script was checked', async () => {
    routeFetch({ ...LOGINS, '/projects/m1/script': scriptIn() });
    render(withProject(assignedProject(), <ScriptTab />));
    expect(await screen.findByRole('button', { name: 'Đồng ý Kịch bản bản cuối' })).toBeInTheDocument();
  });

  it('is not offered to the overseeing Admin, nor to a Content Manager who does not own the project', async () => {
    for (const project of [assignedProject(), assignedProject({ managerId: 'other-manager' })]) {
      signInAs(project.managerId === 'manager-id' ? 'admin' : 'manager');
      routeFetch({ ...LOGINS, '/projects/m1/script': scriptIn() });
      const { unmount } = render(withProject(project, <ScriptTab />));
      expect(await screen.findByText('CẢNH 1')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Đồng ý Kịch bản bản cuối' })).not.toBeInTheDocument();
      unmount();
    }
  });

  it('is not offered on a script still waiting to be checked', async () => {
    routeFetch({ ...LOGINS, '/projects/m1/script': scriptIn('SUBMITTED') });
    render(withProject(assignedProject(), <ScriptTab />));
    expect(await screen.findByText('CẢNH 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đồng ý Kịch bản bản cuối' })).not.toBeInTheDocument();
  });
});
