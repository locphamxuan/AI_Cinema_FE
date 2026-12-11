import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FinalFilmPanel } from '@/features/production/components/episode/FinalFilmPanel';
import { PublishPanel } from '@/features/production/components/episode/PublishPanel';
import { ContractTab } from '@/features/production/components/project/ContractTab';
import { assignedProject, withProject } from '@/tests/support/projectContext';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import { signInAs } from '@/tests/support/signIn';
import { PERMISSION } from '@/lib/permissions';
import { toast } from '@/components/ui/Toast';
import type { Episode } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const episode = (overrides: Partial<Episode> = {}) =>
  ({ id: 'e1', episodeNumber: 1, title: 'Tập đầu', status: 'COMPLIANCE_PASSED', coinPrice: 5, finalConfirmedAt: null, finalRejectionNote: null, ...overrides }) as Episode;
const panel = (ep: Episode, who: { canConfirm?: boolean; canSendBack?: boolean }, onChanged = vi.fn(async () => undefined)) => (
  <FinalFilmPanel episode={ep} canConfirm={!!who.canConfirm} canSendBack={!!who.canSendBack} onChanged={onChanged} />
);

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('FinalFilmPanel', () => {
  it('lets the Content Manager in charge confirm a checked and priced episode', async () => {
    const calls = routeFetch({ '/episodes/e1/final-confirmation': episode() });
    const onChanged = vi.fn(async () => undefined);
    render(panel(episode(), { canConfirm: true }, onChanged));

    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận Phim bản cuối' }));
    expect(calls).toHaveLength(0);
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận Phim bản cuối' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(calls.some((c) => c.path === '/episodes/e1/final-confirmation' && c.method === 'POST')).toBe(true);
  });

  it('offers confirmation once compliance passed even if Coin price is not set yet', () => {
    render(panel(episode({ coinPrice: null }), { canConfirm: true }));
    expect(screen.getByRole('button', { name: 'Xác nhận Phim bản cuối' })).toBeInTheDocument();
  });

  it('stays hidden until the version passed the legal checks, then shows', () => {
    const { container, rerender } = render(panel(episode({ status: 'LABELED' }), { canConfirm: true }));
    expect(container).toBeEmptyDOMElement();
    rerender(panel(episode(), { canConfirm: true }));
    expect(screen.getByRole('region', { name: 'Phim bản cuối' })).toBeInTheDocument();
  });

  it('shows why the Final Film was sent back', () => {
    render(panel(episode({ finalRejectionNote: 'Âm thanh tập 1 lệch' }), { canConfirm: true }));
    expect(screen.getByRole('note')).toHaveTextContent('Âm thanh tập 1 lệch');
  });

  it('lets the Content Manager in charge send a confirmed film back with a reason', async () => {
    const calls = routeFetch({ '/episodes/e1/final-rejection': episode() });
    render(panel(episode({ finalConfirmedAt: '2026-11-03T00:00:00.000Z' }), { canSendBack: true }));

    await userEvent.click(screen.getByRole('button', { name: 'Trả lại Phim bản cuối' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'Sai màu cảnh cuối');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Trả lại' }));

    await waitFor(() => {
      const sent = calls.find((c) => c.path === '/episodes/e1/final-rejection');
      expect(JSON.parse(sent!.body as string)).toEqual({ reason: 'Sai màu cảnh cuối' });
    });
  });
});

describe('PublishPanel', () => {
  const show = (ep: Episode, who: { canPrice?: boolean; canPublish?: boolean }) =>
    render(<PublishPanel episode={ep} projectStatus="IN_PRODUCTION" canPrice={!!who.canPrice} canPublish={!!who.canPublish} onChanged={vi.fn(async () => undefined)} />);

  it('keeps the Content Manager from publishing until the Final Film was confirmed', async () => {
    routeFetch({ '/episodes/e1/publications': [] });
    show(episode(), { canPublish: true });
    expect(await screen.findByRole('button', { name: 'Phát hành ngay' })).toBeDisabled();
    expect(screen.getByText(/Cần xác nhận Phim bản cuối trước khi phát hành/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu giá' })).not.toBeInTheDocument();
  });

  it('lets the Content Manager in charge publish a confirmed Final Film', async () => {
    const calls = routeFetch({ '/episodes/e1/publications': [] });
    show(episode({ finalConfirmedAt: '2026-11-03T00:00:00.000Z' }), { canPublish: true });
    await userEvent.click(await screen.findByRole('button', { name: 'Phát hành ngay' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Phát hành' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/episodes/e1/publications' && c.method === 'POST')).toBe(true));
  });

  it('lets an account with episode:price only price the episode, with no publish button', async () => {
    routeFetch({ '/episodes/e1/publications': [], '/platform-settings': { episodeCoinPriceMin: 1, episodeCoinPriceMax: 50 } });
    show(episode({ finalConfirmedAt: '2026-11-03T00:00:00.000Z' }), { canPrice: true });
    expect(await screen.findByRole('button', { name: 'Lưu giá' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Phát hành ngay' })).not.toBeInTheDocument();
  });
});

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

  const LIMITS = { defaults: { svodSharePercent: 20, tvodSharePercent: 20 }, max: { svodSharePercent: 50, tvodSharePercent: 50 } };

  it('lets the Content Manager in charge counter-propose a cost and revenue shares', async () => {
    signInAs('manager');
    const calls = routeFetch({ '/projects/m1/contracts': [round], '/contracts/share-limits': LIMITS, '/contracts/c1/counter': round });
    render(withProject(assignedProject(), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: 'Đề xuất giá / tỷ lệ khác' }));
    const send = screen.getByRole('button', { name: 'Gửi đề xuất cho Hãng phim' });
    // The form starts at the round's offer (the template's default shares): the same offer is signed, not countered.
    await waitFor(() => expect(screen.getByLabelText('Chia gói Tháng')).toHaveValue('20'));
    expect(send).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Giá mới'));
    await userEvent.type(screen.getByLabelText('Giá mới'), '120000000');
    await userEvent.clear(screen.getByLabelText('Chia mở khóa tập'));
    await userEvent.type(screen.getByLabelText('Chia mở khóa tập'), '25');
    await waitFor(() => expect(send).toBeEnabled());
    await userEvent.click(send);
    // Signing a new offer cannot be taken back: it asks once first.
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('120.000.000 ₫')).toBeInTheDocument();
    expect(within(dialog).getByText('gói Tháng 20% · mở khóa tập 25%')).toBeInTheDocument();
    expect(calls.some((c) => c.path === '/contracts/c1/counter')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ký và gửi giá' }));
    await waitFor(() => {
      const sent = JSON.parse(calls.find((c) => c.path === '/contracts/c1/counter')!.body as string);
      expect(sent).toEqual({ costVnd: 120_000_000, svodSharePercent: 20, tvodSharePercent: 25 });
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
    expect(screen.queryByText(/đã cam kết cho Hãng phim/)).not.toBeInTheDocument();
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

  it('explains an invalid cost or a share above the ceiling under its field', async () => {
    signInAs('manager');
    routeFetch({ '/projects/m1/contracts': [round], '/contracts/share-limits': LIMITS });
    render(withProject(assignedProject(), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: 'Đề xuất giá / tỷ lệ khác' }));
    await waitFor(() => expect(screen.getByLabelText('Chia gói Tháng')).toHaveValue('20'));
    await userEvent.clear(screen.getByLabelText('Giá mới'));
    await userEvent.type(screen.getByLabelText('Giá mới'), '1500');
    expect(screen.getByRole('alert')).toHaveTextContent(/số tiền dương/);
    await userEvent.clear(screen.getByLabelText('Giá mới'));
    await userEvent.type(screen.getByLabelText('Giá mới'), '120000000');
    await userEvent.clear(screen.getByLabelText('Chia gói Tháng'));
    await userEvent.type(screen.getByLabelText('Chia gói Tháng'), '51');
    expect(screen.getByRole('alert')).toHaveTextContent('Tối đa 50%');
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

  it('allows resending the template only after episode scripts were completed', async () => {
    signInAs('manager');
    const calls = routeFetch({ '/projects/m1/contracts': [] });
    render(withProject(assignedProject({ scriptCompletedAt: '2026-12-01T00:00:00.000Z' }), <ContractTab />));

    await userEvent.click(await screen.findByRole('button', { name: /Gửi lại hợp đồng mẫu/ }));
    await waitFor(() => expect(calls.some((c) => c.path === '/projects/m1/contracts' && c.method === 'POST')).toBe(true));
  });
});

describe('FinalFilmPanel – poster check before confirming', () => {
  const withPoster = (poster: { set: boolean; fromStudio: boolean }) => (
    <FinalFilmPanel episode={episode()} canConfirm canSendBack={false} poster={poster} onChanged={vi.fn(async () => undefined)} />
  );

  it('reminds the Content Manager to check the poster the studio sent before confirming', () => {
    routeFetch({});
    render(withPoster({ set: false, fromStudio: true }));
    expect(screen.getByRole('note')).toHaveTextContent(/Hãng phim đã nộp poster/);
  });

  it('asks for a poster when the studio sent none, and says nothing once the poster is set', () => {
    routeFetch({});
    const { unmount } = render(withPoster({ set: false, fromStudio: false }));
    expect(screen.getByRole('note')).toHaveTextContent(/Hãng phim chưa nộp poster/);
    unmount();
    render(withPoster({ set: true, fromStudio: true }));
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });
});
