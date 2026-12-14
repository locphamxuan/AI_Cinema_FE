import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { ChangeStudioModal } from '@/features/production/components/project/HandoffModals';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import type { ProjectDetail } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

/** In production with 50 M left and the whole project handed to the current studio for 100 M. */
const producing = () =>
  assignedProject({
    status: 'IN_PRODUCTION',
    cost: { budgetVnd: 200_000_000, committedVnd: 150_000_000, remainingVnd: 50_000_000 },
    seasons: [{ id: 's1', seasonNumber: 1, title: null, episodes: [{ id: 'e1' }, { id: 'e2' }] }] as never,
    studioHandoffs: [{ id: 'h1', seasonId: null, milestoneStatus: 'IN_PRODUCTION', offeredFeeVnd: 100_000_000 }] as never,
  } as Partial<ProjectDetail>);

async function fill({ email = 'moi@studio.vn', name = 'Studio Mới', fee = '120000000', kept = '', reason = 'Hãng phim cũ trễ hạn' } = {}) {
  if (name) await userEvent.type(screen.getByLabelText('Tên Hãng phim'), name);
  if (email) await userEvent.type(screen.getByLabelText('Email Hãng phim'), email);
  if (kept) await userEvent.type(screen.getByLabelText('Đã chi hoặc đền bù cho Hãng phim cũ'), kept);
  if (fee) await userEvent.type(screen.getByLabelText('Giá trị hợp đồng đề xuất'), fee);
  if (reason) await userEvent.type(screen.getByLabelText(/Lý do đổi Hãng phim/), reason);
}

const submitButton = () => screen.getByRole('button', { name: 'Đổi Hãng phim' });

beforeEach(() => {
  localStorage.clear();
  vi.mocked(toast.error).mockClear();
  signInAs('admin');
});
afterEach(() => vi.unstubAllGlobals());

describe('ChangeStudioModal', () => {
  it('sends the typed studio, the fee, the kept part and the reason, then reloads and closes', async () => {
    const calls = routeFetch({ '/projects/m1/studio-change': [] });
    const reload = vi.fn(async () => undefined);
    const onClose = vi.fn();
    render(withProject(producing(), <ChangeStudioModal onClose={onClose} />, reload));

    expect(screen.getByText(/Giá trị hợp đồng của Hãng phim cũ: 100\.000\.000/)).toBeInTheDocument();
    await fill({ kept: '20000000' });
    // 50 M left + 100 M freed - 20 M kept.
    expect(screen.getByText(/Tối đa 130\.000\.000/)).toBeInTheDocument();
    await userEvent.click(submitButton());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const sent = calls.find((c) => c.path === '/projects/m1/studio-change')!;
    expect(sent.method).toBe('POST');
    expect(Object.fromEntries((sent.body as FormData).entries())).toEqual({
      studioEmail: 'moi@studio.vn',
      studioName: 'Studio Mới',
      reason: 'Hãng phim cũ trễ hạn',
      offeredFeeVnd: '120000000',
      forfeitedVnd: '20000000',
    });
    expect(reload).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Đã đổi Hãng phim, gửi bản yêu cầu và hợp đồng mẫu cho Hãng phim mới');
  });

  it('calls the fee a proposal and says the new studio gets a contract to quote and sign', () => {
    routeFetch({});
    render(withProject(producing(), <ChangeStudioModal onClose={vi.fn()} />));

    expect(screen.getByLabelText('Giá trị hợp đồng đề xuất')).toBeInTheDocument();
    expect(screen.getByText('Giá trị hợp đồng đề xuất cho Hãng phim mới (₫)')).toBeInTheDocument();
    expect(screen.getByText(/Giá chính thức là giá hai bên ký trong hợp đồng/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent('Hãng phim mới nhận bản yêu cầu và hợp đồng mẫu trên Cổng hãng phim');
  });

  it('blocks a fee above what the budget allows and says the signed budget is fixed', async () => {
    routeFetch({});
    render(withProject(producing(), <ChangeStudioModal onClose={vi.fn()} />));

    await fill({ fee: '160000000' });
    expect(screen.getByText(/Vượt ngân sách còn lại; không cấp thêm được vì ngân sách đã chốt theo hợp đồng đã ký/)).toBeInTheDocument();
    expect(submitButton()).toBeDisabled();
  });

  it('blocks keeping more than the old studio was offered', async () => {
    routeFetch({});
    render(withProject(producing(), <ChangeStudioModal onClose={vi.fn()} />));

    await fill({ kept: '100000001' });
    expect(submitButton()).toBeDisabled();
  });

  it('needs the studio email, a name of two letters or more and a reason of five', async () => {
    routeFetch({});
    render(withProject(producing(), <ChangeStudioModal onClose={vi.fn()} />));

    await fill({ email: '' });
    expect(submitButton()).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Email Hãng phim'), 'moi@studio.vn');
    expect(submitButton()).toBeEnabled();
    await userEvent.clear(screen.getByLabelText(/Lý do đổi Hãng phim/));
    await userEvent.type(screen.getByLabelText(/Lý do đổi Hãng phim/), 'trễ');
    expect(submitButton()).toBeDisabled();
  });

  it('offers a season as the scope and frees only what that season was given', async () => {
    const project = producing();
    render(withProject(project, <ChangeStudioModal onClose={vi.fn()} />));
    routeFetch({});

    await userEvent.selectOptions(screen.getByLabelText('Phạm vi giao việc'), 's1');
    expect(screen.getByText(/Giá trị hợp đồng của Hãng phim cũ: 0/)).toBeInTheDocument();
    expect(screen.getByText(/Tối đa 50\.000\.000/)).toBeInTheDocument();
  });

  it('shows the refusal of the API and keeps the form open', async () => {
    routeFetch({ '/projects/m1/studio-change': failWith(409, 'The studio of this project changed meanwhile; reload it') });
    const onClose = vi.fn();
    const reload = vi.fn(async () => undefined);
    render(withProject(producing(), <ChangeStudioModal onClose={onClose} />, reload));

    await fill();
    await userEvent.click(submitButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thực hiện được', 'Hãng phim của dự án vừa thay đổi; hãy tải lại. Màn hình đã được tải lại.'));
    expect(onClose).not.toHaveBeenCalled();
    // 409: the project changed meanwhile, so it is loaded again.
    expect(reload).toHaveBeenCalled();
    expect(screen.getByLabelText('Email Hãng phim')).toHaveValue('moi@studio.vn');
  });

  it('blocks a phone number the API would refuse', async () => {
    routeFetch({});
    render(withProject(producing(), <ChangeStudioModal onClose={vi.fn()} />));

    await fill();
    await userEvent.type(screen.getByLabelText('Số điện thoại Hãng phim'), '12ab');
    expect(screen.getByText('Chỉ gồm 6–30 chữ số và các ký tự + ( ) . -')).toBeInTheDocument();
    expect(submitButton()).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Số điện thoại Hãng phim'));
    await userEvent.type(screen.getByLabelText('Số điện thoại Hãng phim'), '028 3888 0000');
    expect(submitButton()).toBeEnabled();
  });
});
