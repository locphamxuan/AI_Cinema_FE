import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformSettingsPanel } from '@/features/admin/components/PlatformSettingsPanel';
import { mockApi } from '@/tests/support/mockApi';
import { signInAs } from '@/tests/support/signIn';

const LABEL = 'Số phim Guest cần xem trước khi hiện phim tương tự';
const settings = {
  freeStarterEpisodeCount: 2,
  guestSimilarAfterMovies: 1,
  coinRateVnd: 1000,
  episodeCoinPriceMin: 1,
  episodeCoinPriceMax: 50,
  playbackHeartbeatTimeoutSeconds: 90,
  subscriptionCancelWindowHours: 24,
  planRenewalGraceHours: 48,
  newMemberBonusCoins: 0,
  coinTopUpMinVnd: 10000,
  coinTopUpMaxVnd: 2000000,
  refundOnRemoval: true,
  updatedAt: '2026-10-01T00:00:00.000Z',
};

describe('PlatformSettingsPanel guestSimilarAfterMovies', () => {
  it('saves how many movies a Guest watches before similar titles show', async () => {
    signInAs('admin');
    const fetchMock = mockApi({ 'GET /platform-settings': settings, 'PATCH /platform-settings': settings });
    render(<PlatformSettingsPanel />);

    const input = await screen.findByLabelText(LABEL);
    expect(input).toHaveValue(1);
    await userEvent.clear(input);
    await userEvent.type(input, '3');
    await userEvent.click(screen.getByRole('button', { name: /Lưu/ }));
    expect(await screen.findByText('1 → 3 phim')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([url, init]) => init?.method === 'PATCH' && String(url).endsWith('/platform-settings'));
      expect(call && JSON.parse(String(call[1]?.body))).toEqual({ guestSimilarAfterMovies: 3 });
    });
  });

  it('refuses a value outside 1–20 like the API does', async () => {
    signInAs('admin');
    mockApi({ 'GET /platform-settings': settings });
    render(<PlatformSettingsPanel />);

    const input = await screen.findByLabelText(LABEL);
    await userEvent.clear(input);
    await userEvent.type(input, '0');
    expect(screen.getByText('Nhập số nguyên từ 1 đến 20.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu/ })).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, '21');
    expect(screen.getByText('Nhập số nguyên từ 1 đến 20.')).toBeInTheDocument();
  });

  it('applies the API ceilings of the other settings too', async () => {
    signInAs('admin');
    mockApi({ 'GET /platform-settings': settings });
    render(<PlatformSettingsPanel />);

    const heartbeat = await screen.findByLabelText('Tự ngắt khi mất tín hiệu');
    await userEvent.clear(heartbeat);
    await userEvent.type(heartbeat, '3601');
    expect(screen.getByText('Nhập số nguyên từ 10 đến 3.600.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu/ })).toBeDisabled();

    const rate = screen.getByLabelText('Tỷ giá Coin');
    await userEvent.clear(rate);
    await userEvent.type(rate, '1000001');
    expect(screen.getByText('Nhập số nguyên từ 1 đến 1.000.000.')).toBeInTheDocument();
  });
});

