import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContractTab } from '@/features/production/components/project/ContractTab';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import { PERMISSION } from '@/lib/permissions';
import { toast } from '@/components/ui/Toast';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('ContractTab', () => {
  const round = {
    id: 'c1',
    projectId: 'm1',
    studioId: 'st1',
    handoffId: null,
    round: 1,
    previousId: null,
    costVnd: 150_000_000,
    proposedBy: 'STUDIO',
    status: 'STUDIO_SIGNED',
    terms: 'Giao đúng hạn',
    adminSignedAt: null,
    adminSignedBy: null,
    studioSignedAt: '2026-11-04T00:00:00.000Z',
    createdAt: '2026-11-03T00:00:00.000Z',
    studio: { id: 'st1', name: 'Lumen Studio' },
    handoff: null,
  };
  it('lets the Content Manager in charge sign the round the studio signed, with no hand-off yet', async () => {
    signInAs('manager');
    const calls = routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/sign': round });
    render(withProject(assignedProject(), <ContractTab />));

    expect(await screen.findByText(/Hợp đồng với Hãng phim Lumen Studio/)).toBeInTheDocument();
    expect(await screen.findByText(/tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng/)).toBeInTheDocument();
    const sign = screen.getByRole('button', { name: /Đồng ý/ });
    await userEvent.click(sign);
    // Signing completes the contract and hands the project off: it asks once first.
    const dialog = await screen.findByRole('dialog');
    expect(calls.some((c) => c.path === '/contracts/c1/sign')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đồng ý và ký' }));
    await waitFor(() => {
      expect(calls.some((c) => c.path === '/contracts/c1/sign' && c.method === 'POST')).toBe(true);
    });
  });

  it("signs with AI Cinema's signature image from the platform settings: the Content Manager keeps none (11/12/2026)", async () => {
    signInAs('manager');
    const calls = routeFetch({ '/projects/m1/contracts': [round] });
    render(withProject(assignedProject(), <ContractTab />));

    expect(await screen.findByRole('button', { name: /Đồng ý/ })).toBeEnabled();
    expect(screen.queryByRole('link', { name: /Tải ảnh chữ ký/ })).not.toBeInTheDocument();
    expect(calls.some((c) => c.path.includes('signature'))).toBe(false);
  });

  const DEFAULT = { defaultCommissionPercent: 20 };

  it('lets the Content Manager in charge counter-propose a cost and a commission, with no ceiling', async () => {
    signInAs('manager');
    const calls = routeFetch({ '/projects/m1/contracts': [round], '/contracts/default-commission': DEFAULT, '/contracts/c1/counter': round });
    render(withProject(assignedProject(), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: 'Đề xuất giá / hoa hồng khác' }));
    const send = screen.getByRole('button', { name: 'Gửi đề xuất cho Hãng phim' });
    // The form starts at the round's offer (the template's default commission): the same offer is signed, not countered.
    await waitFor(() => expect(screen.getByLabelText('Hoa hồng mở khóa tập')).toHaveValue('20'));
    expect(send).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Giá trị hợp đồng mới'));
    await userEvent.type(screen.getByLabelText('Giá trị hợp đồng mới'), '120000000');
    await userEvent.clear(screen.getByLabelText('Hoa hồng mở khóa tập'));
    await userEvent.type(screen.getByLabelText('Hoa hồng mở khóa tập'), '85');
    await waitFor(() => expect(send).toBeEnabled());
    await userEvent.click(send);
    // Signing a new offer cannot be taken back: it asks once first.
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('120.000.000 ₫')).toBeInTheDocument();
    expect(within(dialog).getByText('85% doanh thu mở khóa tập')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/contracts/c1/counter')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ký và gửi đề xuất' }));
    await waitFor(() => {
      const sent = JSON.parse(calls.find((c) => c.path === '/contracts/c1/counter')!.body as string);
      expect(sent).toEqual({ costVnd: 120_000_000, commissionPercent: 85 });
    });
  });

  const doc = { id: 'd1', side: 'STUDIO', fileName: 'studio.pdf', sizeBytes: 10, checksum: 'x', uploadedAt: '2026-11-04T00:00:00.000Z' };

  it('shows the overseeing Admin the negotiation and the signed PDFs, without any decision', async () => {
    signInAs('admin');
    routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/documents': [doc] });
    render(withProject(assignedProject(), <ContractTab />));

    await screen.findByText(/Hợp đồng với Hãng phim Lumen Studio/);
    expect(await screen.findByRole('button', { name: 'Bản Hãng phim đã ký' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đồng ý/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Ngân sách còn lại')).not.toBeInTheDocument();
    expect(screen.getByText('150.000.000 ₫')).toBeInTheDocument();
  });

  it('downloads the unsigned contract the studio received, and says when it cannot', async () => {
    signInAs('manager');
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const calls = routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/documents': [doc], '/contracts/c1/template': {} });
    render(withProject(assignedProject(), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: 'Hợp đồng chưa ký (bản Hãng phim nhận)' }));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalled());
    expect(calls.some((c) => c.path === '/contracts/c1/template')).toBe(true);

    routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/documents': [doc], '/contracts/c1/template': failWith(404, 'gone') });
    await userEvent.click(screen.getByRole('button', { name: 'Hợp đồng chưa ký (bản Hãng phim nhận)' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không tải được hợp đồng', 'Thử lại sau.'));
  });

  it('shows an account without contract:document.read the rounds only: no PDF request, which the backend refuses it', async () => {
    signInAs('admin', [PERMISSION.PROJECT_READ_ALL]);
    const calls = routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/documents': [doc] });
    render(withProject(assignedProject(), <ContractTab />));

    await screen.findByText(/Hợp đồng với Hãng phim Lumen Studio/);
    expect(calls.some((c) => c.path === '/contracts/c1/documents')).toBe(false);
    expect(screen.queryByRole('button', { name: 'Bản Hãng phim đã ký' })).not.toBeInTheDocument();
    // Without contract documents nor the right to negotiate, the round shows no price.
    expect(screen.queryByText(/Bên đề xuất giá/)).not.toBeInTheDocument();
    expect(screen.queryByText(/150\.000\.000/)).not.toBeInTheDocument();
  });

  it('explains an invalid cost or a commission outside 0-100% under its field', async () => {
    signInAs('manager');
    routeFetch({ '/projects/m1/contracts': [round], '/contracts/default-commission': DEFAULT });
    render(withProject(assignedProject(), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: 'Đề xuất giá / hoa hồng khác' }));
    await waitFor(() => expect(screen.getByLabelText('Hoa hồng mở khóa tập')).toHaveValue('20'));
    await userEvent.clear(screen.getByLabelText('Giá trị hợp đồng mới'));
    await userEvent.type(screen.getByLabelText('Giá trị hợp đồng mới'), '1500');
    expect(screen.getByRole('alert')).toHaveTextContent(/số tiền dương/);
    await userEvent.clear(screen.getByLabelText('Giá trị hợp đồng mới'));
    await userEvent.type(screen.getByLabelText('Giá trị hợp đồng mới'), '120000000');
    await userEvent.clear(screen.getByLabelText('Hoa hồng mở khóa tập'));
    await userEvent.type(screen.getByLabelText('Hoa hồng mở khóa tập'), '101');
    expect(screen.getByRole('alert')).toHaveTextContent('Nhập số nguyên từ 0 đến 100.');
    expect(screen.getByRole('button', { name: 'Gửi đề xuất cho Hãng phim' })).toBeDisabled();
  });

  it('says in Vietnamese why a round signed before signature images cannot be completed, and reloads', async () => {
    signInAs('manager');
    vi.mocked(toast.error).mockClear();
    const missing = "The other side's signature image of this round is missing; the round must be sent again";
    const calls = routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/sign': failWith(409, missing) });
    render(withProject(assignedProject(), <ContractTab />));

    await screen.findByText(/tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng/);
    await userEvent.click(screen.getByRole('button', { name: /Đồng ý/ }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đồng ý và ký' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Không thực hiện được', expect.stringContaining('thiếu ảnh chữ ký của bên kia')),
    );
    expect(calls.filter((c) => c.path === '/projects/m1/contracts' && c.method === 'GET').length).toBeGreaterThan(1);
  });

  it('saves the unsigned contract under the contract number the backend prints on it', async () => {
    signInAs('manager');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }));
    const names: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    routeFetch({ '/projects/m1/contracts': [round], '/contracts/c1/documents': [doc], '/contracts/c1/template': {} });
    render(withProject(assignedProject(), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: 'Hợp đồng chưa ký (bản Hãng phim nhận)' }));
    await waitFor(() => expect(names).toEqual(['hop-dong-chua-ky-AIC-2026-C1-R1.pdf']));
    click.mockRestore();
  });

  it('groups the round into contract, value, signatures and documents, and never speaks of payments made', async () => {
    signInAs('manager');
    const signed = { ...round, status: 'SIGNED', commissionPercent: 25, adminSignedAt: '2026-11-05T00:00:00.000Z', adminSignedBy: { id: 'u1', fullName: 'Quản Lý Một', email: 'm@x.vn' } };
    routeFetch({ '/projects/m1/contracts': [signed], '/contracts/c1/documents': [doc] });
    render(withProject(assignedProject(), <ContractTab />));

    const info = await screen.findByRole('region', { name: 'Thông tin hợp đồng' });
    expect(within(info).getByText('AIC-2026-C1-R1')).toBeInTheDocument();
    const value = screen.getByRole('region', { name: 'Giá trị & hoa hồng' });
    expect(within(value).getByText('150.000.000 ₫')).toBeInTheDocument();
    expect(within(value).getByText('25% doanh thu mở khóa tập')).toBeInTheDocument();
    expect(within(value).getByText(/Trả một lần sau khi Quản lý nội dung duyệt đủ các tập/)).toBeInTheDocument();
    const signatures = screen.getByRole('region', { name: 'Chữ ký' });
    expect(within(signatures).getAllByText('Đã ký')).toHaveLength(2);
    expect(within(signatures).getByText(/Quản Lý Một/)).toBeInTheDocument();
    expect(screen.queryByText(/đã trả|còn nợ|phí sản xuất/i)).not.toBeInTheDocument();
  });

  it('shows the latest round first and folds the earlier ones away', async () => {
    signInAs('manager');
    const first = { ...round, status: 'SUPERSEDED' };
    const second = { ...round, id: 'c2', round: 2, previousId: 'c1', costVnd: 140_000_000, proposedBy: 'ADMIN', status: 'ADMIN_COUNTERED', createdAt: '2026-11-05T00:00:00.000Z' };
    routeFetch({ '/projects/m1/contracts': [first, second] });
    render(withProject(assignedProject(), <ContractTab />));

    expect(await screen.findByText('Các vòng trước (1)')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)[0]).toBe('Vòng 2');
  });

  it('allows resending the template only after episode scripts were completed', async () => {
    signInAs('manager');
    const calls = routeFetch({ '/projects/m1/contracts': [] });
    render(withProject(assignedProject({ scriptCompletedAt: '2026-12-01T00:00:00.000Z' }), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: /Gửi lại hợp đồng mẫu/ }));
    await waitFor(() => expect(calls.some((c) => c.path === '/projects/m1/contracts' && c.method === 'POST')).toBe(true));
  });
});
