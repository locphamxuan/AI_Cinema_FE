import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateProjectModal } from '@/features/production/components/list/CreateProjectModal';
import { routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/manager/projects',
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

const page = <T,>(data: T[]) => ({ data, meta: { totalItems: data.length, currentPage: 1, totalPages: 1, itemsPerPage: 50 } });

it('lets a Content Manager create a project with its studio, without seasons, and own it', async () => {
  signInAs('manager');
  const calls = routeFetch({
    '/genres': page([{ id: 'g1', name: 'Kinh dị' }]),
    '/studios': [{ id: 'st1', name: 'Lumen Studio', email: 'lumen@x.vn', isActive: true }],
    '/projects': { id: 'm-new' },
    '/projects/m-new/idea-files': { id: 'f1' },
  });
  const onCreated = vi.fn();
  render(<CreateProjectModal onClose={vi.fn()} onCreated={onCreated} />);

  await userEvent.type(screen.getByLabelText('Tên phim'), 'Vùng dịch 704');
  await userEvent.selectOptions(screen.getByLabelText('Loại phim'), 'FEATURE_FILM');
  await userEvent.type(screen.getByLabelText(/Ý tưởng phim/), 'Một thị trấn bị phong toả sau dịch bệnh lạ.');
  await userEvent.click(await screen.findByRole('button', { name: 'Kinh dị' }));
  // No Reviewer or Creator to pick any more: the Content Manager who creates the project owns it.
  expect(screen.queryByLabelText(/Reviewer/)).toBeNull();
  expect(screen.queryByLabelText(/Creator/)).toBeNull();
  await userEvent.selectOptions(screen.getByLabelText('Hãng phim (tuỳ chọn)'), await screen.findByRole('option', { name: 'Lumen Studio' }));
  await userEvent.selectOptions(screen.getByLabelText('Độ tuổi'), 'T18');
  // The budget is entered with the project: it is the ceiling of the studio's contract.
  expect(screen.getByRole('button', { name: 'Tạo dự án' })).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent('nhập ngân sách sản xuất');
  await userEvent.type(screen.getByLabelText('Ngân sách sản xuất (₫)'), '1500');
  expect(screen.getByText(/Số tiền là bội số 1.000 ₫, tối đa 100.000.000.000/)).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText('Ngân sách sản xuất (₫)'));
  await userEvent.type(screen.getByLabelText('Ngân sách sản xuất (₫)'), '200.000.000');
  expect(screen.getByText(/= 200\.000\.000/)).toBeInTheDocument();
  // Seasons and episodes come afterwards; idea and synopsis files are picked here and go up once it exists.
  expect(screen.queryByText(/Mùa và tập/)).not.toBeInTheDocument();
  await userEvent.upload(screen.getByLabelText('Tải lên tệp ý tưởng gửi Hãng phim'), new File(['y'], 'y-tuong.pdf', { type: 'application/pdf' }));
  await userEvent.upload(screen.getByLabelText('Tải lên tệp tóm tắt cho người xem'), new File(['t'], 'tom-tat.txt', { type: 'text/plain' }));
  expect(screen.getByText('y-tuong.pdf')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Tạo dự án' }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith('m-new'));

  const created = calls.find((c) => c.path === '/projects' && c.method === 'POST');
  const body = JSON.parse(created!.body as string);
  expect(body).toMatchObject({ projectType: 'FEATURE_FILM', studioId: 'st1', genreIds: ['g1'], ageRating: 'T18', budgetVnd: 200_000_000 });
  expect(body).not.toHaveProperty('seasons');
  expect(body).not.toHaveProperty('managerId');
  expect(body).not.toHaveProperty('creatorId');
  expect(calls.some((c) => c.path === '/users')).toBe(false);
  const uploads = calls.filter((c) => c.path === '/projects/m-new/idea-files').map((c) => c.search.get('purpose'));
  expect(uploads).toEqual(['IDEA', 'SYNOPSIS']);
});
