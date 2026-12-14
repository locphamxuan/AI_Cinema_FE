import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from '@/components/ui/Toast';
import { ReviewPanel } from '@/features/production/components/episode/ReviewPanel';
import { failWith, routeFetch } from '@/tests/support/routeFetch';
import type { ComplianceCheck, EpisodeStatus, ReviewSheet } from '@/types/production';

vi.mock('@/components/ui/Toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const policy = { id: 'p1', name: 'Nghị định 142', documentReference: null };

function sheet(status: EpisodeStatus, overrides: Partial<ReviewSheet> = {}): ReviewSheet {
  return {
    id: 'a1',
    version: 3,
    ingestStatus: 'READY',
    proposedLabelType: 'AI_GENERATED',
    aiContentLabel: null,
    complianceChecks: [],
    contentReviews: [],
    isApprovedVersion: status !== 'IN_REVIEW',
    aiDisclosure: { aiGeneratedParts: ['video', 'voice'], noRealPersonLikeness: true, noCopyrightedMaterial: false },
    durationCheck: { targetSeconds: 600, actualSeconds: 660, deviationSeconds: 60, warning: true },
    episode: { id: 'e1', episodeNumber: 1, title: 'Tập 1', status, targetDurationSeconds: 600, movie: { id: 'm1', title: 'Phim', status: 'IN_PRODUCTION' } },
    ...overrides,
  } as ReviewSheet;
}

const renderPanel = (s: ReviewSheet, canAct = true) => {
  const onChanged = vi.fn(async () => undefined);
  render(<ReviewPanel sheet={s} canAct={canAct} onChanged={onChanged} />);
  return onChanged;
};

const bodyOf = (calls: ReturnType<typeof routeFetch>, path: string) => JSON.parse(calls.find((c) => c.path === path)!.body as string);

beforeEach(() => vi.mocked(toast.error).mockClear());
afterEach(() => vi.unstubAllGlobals());

describe('ReviewPanel - the review sheet', () => {
  it('shows the duration warning, the AI parts and the pledges the studio gave', () => {
    routeFetch({});
    renderPanel(sheet('IN_REVIEW'), false);
    expect(screen.getByText(/mục tiêu/)).toHaveClass('text-warning');
    expect(screen.getByText('Video, Giọng nói')).toBeInTheDocument();
    expect(screen.getByText('Hãng phim đã cam kết')).toBeInTheDocument();
    expect(screen.getByText('Hãng phim chưa cam kết')).toBeInTheDocument();
  });

  it('lets the Content Manager in charge approve a version under review', async () => {
    const calls = routeFetch({ '/media-assets/a1/reviews': {} });
    const onChanged = renderPanel(sheet('IN_REVIEW'));

    await userEvent.click(screen.getByRole('button', { name: 'Duyệt' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt bản này' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(bodyOf(calls, '/media-assets/a1/reviews')).toMatchObject({ decision: 'APPROVED' });
  });

  it('sends the studio a change request with the comments', async () => {
    const calls = routeFetch({ '/media-assets/a1/reviews': {} });
    const onChanged = renderPanel(sheet('IN_REVIEW'));

    await userEvent.click(screen.getByRole('button', { name: 'Yêu cầu sửa' }));
    const dialog = await screen.findByRole('dialog');
    const send = within(dialog).getByRole('button', { name: 'Gửi yêu cầu sửa' });
    await userEvent.type(within(dialog).getByRole('textbox'), 'méo');
    expect(send).toBeDisabled();
    await userEvent.type(within(dialog).getByRole('textbox'), ' mặt ở phút 03:10');
    await userEvent.click(send);

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(bodyOf(calls, '/media-assets/a1/reviews')).toEqual({ decision: 'CHANGES_REQUESTED', comments: 'méo mặt ở phút 03:10' });
  });

  it('gives anyone else the sheet without a decision', () => {
    routeFetch({});
    renderPanel(sheet('IN_REVIEW'), false);
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yêu cầu sửa' })).not.toBeInTheDocument();
  });

  it('offers no approval while the version is still processing', () => {
    routeFetch({});
    renderPanel(sheet('IN_REVIEW', { ingestStatus: 'TRANSCODING' }));
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
  });

  it('lists the past decisions on the version', () => {
    routeFetch({});
    renderPanel(
      sheet('IN_REVIEW', {
        contentReviews: [{ id: 'r1', decision: 'CHANGES_REQUESTED', comments: 'Âm thanh rè', createdAt: '2026-11-02T00:00:00.000Z', reviewer: { id: 'r', fullName: 'Reviewer Một', email: 'r@x.vn' } }],
      }),
    );
    expect(screen.getByText('Lịch sử duyệt bản này')).toBeInTheDocument();
    expect(screen.getByText('Âm thanh rè')).toBeInTheDocument();
  });

  it('shows the refusal of the API and changes nothing', async () => {
    routeFetch({ '/media-assets/a1/reviews': failWith(409, 'Cannot review media while the episode is PROCESSING') });
    const onChanged = renderPanel(sheet('IN_REVIEW'));

    await userEvent.click(screen.getByRole('button', { name: 'Duyệt' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt bản này' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Không thực hiện được', 'Không thể duyệt bản phim khi tập đang ở trạng thái Đang xử lý video. Màn hình đã được tải lại.'));
    // 409: the episode changed meanwhile, so the screen is loaded again.
    expect(onChanged).toHaveBeenCalled();
  });
});

describe('ReviewPanel - the compliance check (BR-42)', () => {
  const form = () => screen.getByRole('form', { name: 'Kết quả kiểm tra tuân thủ' });
  const pass = (name: string) => userEvent.click(within(within(form()).getByText(name).parentElement!).getByLabelText('Đạt'));
  const compared = () => userEvent.click(screen.getByLabelText('Tôi đã đối chiếu tập phim với các chính sách đang áp dụng'));
  const inForce = [
    {
      id: 'p2', name: 'Quy định an toàn nội dung', type: 'CONTENT_POLICY', version: '1.0', documentReference: null,
      content: 'Tập phim không được chứa:\n- Bạo lực cực đoan.', effectiveFrom: null, effectiveTo: null, isActive: true,
      createdAt: '2026-05-01T00:00:00.000Z', updatedAt: '2026-05-01T00:00:00.000Z',
    },
  ];

  it('shows the policies in force beside the form and asks the Content Manager to confirm comparing them', async () => {
    routeFetch({ '/policies/in-force': inForce, '/media-assets/a1/compliance-checks': {} });
    renderPanel(sheet('LABELED'));

    const policies = screen.getByRole('region', { name: 'Chính sách cần đối chiếu' });
    expect(await within(policies).findByText('Quy định an toàn nội dung')).toBeInTheDocument();
    expect(within(policies).getByText('Bạo lực cực đoan.')).toBeInTheDocument();
    expect(within(policies).getAllByText('Chưa có chính sách loại này đang áp dụng.')).toHaveLength(2);

    await pass('Thông báo theo Nghị định 142');
    await pass('An toàn nội dung');
    await userEvent.click(screen.getByRole('radio', { name: 'Không' }));
    expect(screen.getByRole('button', { name: 'Xác nhận đã đối chiếu chính sách' })).toBeDisabled();
    await compared();
    expect(screen.getByRole('button', { name: /Xác nhận đã kiểm tra và đạt/ })).toBeEnabled();
  });

  it('records a passing check once every item is answered', async () => {
    const calls = routeFetch({ '/media-assets/a1/compliance-checks': {} });
    const onChanged = renderPanel(sheet('LABELED'));

    const submit = screen.getByRole('button', { name: /Hoàn tất các mục kiểm tra/ });
    expect(submit).toBeDisabled();
    await pass('Thông báo theo Nghị định 142');
    await pass('An toàn nội dung');
    await userEvent.click(screen.getByRole('radio', { name: 'Không' }));
    await compared();
    await userEvent.click(screen.getByRole('button', { name: /Xác nhận đã kiểm tra và đạt/ }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(bodyOf(calls, '/media-assets/a1/compliance-checks')).toEqual({
      decree142Notice: { result: 'PASS' },
      contentSafety: { result: 'PASS' },
      depictsRealPersonOrEvent: false,
    });
  });

  it('needs a reason of five letters for a failed item, then records the failure', async () => {
    const calls = routeFetch({ '/media-assets/a1/compliance-checks': {} });
    renderPanel(sheet('LABELED'));

    await pass('Thông báo theo Nghị định 142');
    await userEvent.click(within(within(form()).getByText('An toàn nội dung').parentElement!).getByLabelText('Không đạt'));
    await userEvent.click(screen.getByRole('radio', { name: 'Có' }));
    await userEvent.type(screen.getByLabelText('Lý do không đạt: An toàn nội dung'), 'bạo');
    expect(screen.getByRole('button', { name: /Hoàn tất các mục kiểm tra/ })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Lý do không đạt: An toàn nội dung'), ' lực');
    await userEvent.type(screen.getByLabelText('Ghi chú người/sự kiện thật'), 'Giống ca sĩ có thật');
    await compared();
    await userEvent.click(screen.getByRole('button', { name: /Ghi nhận không đạt/ }));

    await waitFor(() =>
      expect(bodyOf(calls, '/media-assets/a1/compliance-checks')).toEqual({
        decree142Notice: { result: 'PASS' },
        contentSafety: { result: 'FAIL', failureReason: 'bạo lực' },
        depictsRealPersonOrEvent: true,
        realPersonNote: 'Giống ca sĩ có thật',
      }),
    );
  });

  it('warns that the real-person item cannot pass without the pledge of the studio', () => {
    routeFetch({});
    renderPanel(sheet('LABELED', { aiDisclosure: { aiGeneratedParts: [], noRealPersonLikeness: false, noCopyrightedMaterial: true } }));
    expect(screen.getByText(/Hãng phim chưa cam kết không dùng hình ảnh giống người thật/)).toBeInTheDocument();
  });

  it('shows saved results read-only to someone who cannot act', () => {
    routeFetch({});
    const checks: ComplianceCheck[] = [
      { id: 'k1', checkType: 'CONTENT_SAFETY', result: 'FAIL', failureReason: 'Cảnh máu me', checkedAt: '2026-11-03T00:00:00.000Z', policy },
    ];
    renderPanel(sheet('COMPLIANCE_PASSED', { complianceChecks: checks }), false);
    expect(screen.getByText('Cảnh máu me')).toBeInTheDocument();
    expect(screen.getByText('· theo Nghị định 142')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Chính sách cần đối chiếu' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hoàn tất|Xác nhận đã kiểm tra/ })).not.toBeInTheDocument();
  });
});
