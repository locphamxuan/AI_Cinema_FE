import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { ReassignManagerModal, EditProjectModal } from '@/features/production/components/project/ProjectModals';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import type { ProjectDetail } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const IDEA = 'Một cô gái đi tìm người mẹ mất tích giữa cơn mưa Sài Gòn.';
const page = <T,>(data: T[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 100 } });
const GENRES = page([
  { id: 'g1', name: 'Kinh dị' },
  { id: 'g2', name: 'Tâm lý' },
]);

const film = (overrides: Partial<ProjectDetail> = {}) =>
  assignedProject({
    ideaDescription: IDEA,
    synopsis: null,
    genres: [{ id: 'g1', name: 'Kinh dị' }],
    ageRating: null,
    releaseYear: null,
    ideaFiles: [],
    ...overrides,
  });

function editModal(project = film()) {
  const onClose = vi.fn();
  const reload = vi.fn(async () => undefined);
  render(withProject(project, <EditProjectModal onClose={onClose} />, reload));
  return { onClose, reload };
}

const save = () => screen.getByRole('button', { name: 'Lưu' });
const sentPatch = (calls: ReturnType<typeof routeFetch>) =>
  JSON.parse(calls.find((c) => c.path === '/projects/m1' && c.method === 'PATCH')!.body as string);

beforeEach(() => {
  localStorage.clear();
  vi.mocked(toast.error).mockClear();
  signInAs('manager');
});
afterEach(() => vi.unstubAllGlobals());

describe('EditProjectModal', () => {
  it('puts one attach button under the idea and one under the synopsis, with the files attached', async () => {
    editModal(film({ ideaFiles: [{ id: 'f1', fileName: 'y-tuong.pdf', purpose: 'IDEA', version: 1, sizeBytes: 2048, createdAt: '2026-11-01T00:00:00.000Z' }] as ProjectDetail['ideaFiles'] }));
    expect(screen.getByRole('button', { name: 'Đính kèm tệp ý tưởng' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đính kèm tệp tóm tắt' })).toBeInTheDocument();
    expect(screen.queryByText('Tệp ý tưởng gửi Hãng phim')).not.toBeInTheDocument();
    expect(screen.getByText(/y-tuong\.pdf/)).toBeInTheDocument();
  });

  it('saves what viewers and the studio read, leaving out the fields left empty', async () => {
    const calls = routeFetch({ '/genres': GENRES, '/projects/m1': film() });
    const { onClose, reload } = editModal();

    await userEvent.click(await screen.findByRole('button', { name: 'Tâm lý' }));
    await userEvent.selectOptions(screen.getByLabelText('Độ tuổi'), 'T18');
    await userEvent.type(screen.getByLabelText('Năm phát hành'), '2027');
    await userEvent.click(save());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sentPatch(calls)).toEqual({
      title: 'Mưa Sài Gòn',
      ideaDescription: IDEA,
      genreIds: ['g1', 'g2'],
      ageRating: 'T18',
      releaseYear: 2027,
    });
    expect(reload).toHaveBeenCalled();
  });

  it('needs a title, an idea of 20 characters and one genre', async () => {
    routeFetch({ '/genres': GENRES });
    editModal();
    await screen.findByRole('button', { name: 'Kinh dị' });
    expect(save()).toBeEnabled();

    await userEvent.clear(screen.getByLabelText(/Ý tưởng gửi Hãng phim/));
    await userEvent.type(screen.getByLabelText(/Ý tưởng gửi Hãng phim/), 'Quá ngắn');
    expect(save()).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Ý tưởng gửi Hãng phim/), ' để gửi cho hãng phim đâu');
    expect(save()).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Kinh dị' }));
    expect(save()).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Kinh dị' }));
    await userEvent.clear(screen.getByLabelText('Tên phim'));
    expect(save()).toBeDisabled();
  });

  it('keeps the dialog open and shows the refusal of the API', async () => {
    routeFetch({ '/genres': GENRES, '/projects/m1': failWith(409, 'Cannot edit an episode while the project is CANCELLED') });
    const { onClose, reload } = editModal();

    await screen.findByRole('button', { name: 'Kinh dị' });
    await userEvent.click(save());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thực hiện được', 'Không thể sửa tập khi dự án đang ở trạng thái Đã huỷ. Màn hình đã được tải lại.'));
    expect(onClose).not.toHaveBeenCalled();
    // 409: the project changed meanwhile, so it is loaded again.
    expect(reload).toHaveBeenCalled();
  });
});

describe('ReassignManagerModal (Admin oversight)', () => {
  const managers = page([
    { id: 'manager-id', fullName: 'Manager Một', email: 'm1@x.vn' },
    { id: 'm2', fullName: 'Manager Hai', email: 'm2@x.vn' },
  ]);

  function open() {
    signInAs('admin');
    const onClose = vi.fn();
    const reload = vi.fn(async () => undefined);
    render(withProject(film(), <ReassignManagerModal current={film().manager} onClose={onClose} />, reload));
    return { onClose, reload };
  }

  it('hands the project to another active Content Manager with a reason', async () => {
    const calls = routeFetch({ '/users': managers, '/projects/m1/manager': null });
    const { onClose, reload } = open();

    const confirm = screen.getByRole('button', { name: 'Đổi' });
    expect(confirm).toBeDisabled();
    await screen.findByRole('option', { name: /Manager Hai/ });
    await userEvent.selectOptions(screen.getByLabelText('Quản lý nội dung mới'), 'm2');
    await userEvent.type(screen.getByLabelText('Lý do'), 'Người cũ nghỉ phép dài ngày');
    await userEvent.click(confirm);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(JSON.parse(calls.find((c) => c.path === '/projects/m1/manager')!.body as string)).toEqual({
      managerId: 'm2',
      reason: 'Người cũ nghỉ phép dài ngày',
    });
    expect(reload).toHaveBeenCalled();
  });

  it('never offers the current Content Manager again', async () => {
    routeFetch({ '/users': managers });
    open();
    await screen.findByRole('option', { name: /Manager Hai/ });
    expect(screen.queryByRole('option', { name: /Manager Một/ })).not.toBeInTheDocument();
  });
});
