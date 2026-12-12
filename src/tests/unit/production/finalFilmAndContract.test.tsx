import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FinalFilmPanel } from '@/features/production/components/episode/FinalFilmPanel';
import { PublishPanel } from '@/features/production/components/episode/PublishPanel';
import { routeFetch } from '@/tests/support/routeFetch';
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
