import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';

const handlers = new Map<string, (payload?: unknown) => void>();
const socket = {
  connected: true,
  on: vi.fn((event: string, fn: (payload?: unknown) => void) => handlers.set(event, fn)),
  io: { on: vi.fn((event: string, fn: () => void) => handlers.set(`io:${event}`, fn)) },
  disconnect: vi.fn(),
};
const io = vi.fn<(url: string, options: unknown) => typeof socket>(() => socket);
vi.mock('socket.io-client', () => ({ io: (url: string, options: unknown) => io(url, options) }));
vi.mock('@/lib/authSession', () => ({ authSession: { read: () => ({ accessToken: 'tok' }) } }));

import { DESK_POLL_MS, supportSocketUrl, useSupportDeskLive } from '@/features/staff/hooks/useSupportDeskLive';

function Probe({ onChange, url }: { onChange: (id: string | null) => void; url: string | null }) {
  useSupportDeskLive(onChange, url);
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  handlers.clear();
  io.mockClear();
  socket.disconnect.mockClear();
  socket.connected = true;
});
afterEach(() => vi.useRealTimers());

describe('useSupportDeskLive (staff chat in real time)', () => {
  it('joins the support socket with the Staff token and passes on each changed case', () => {
    const onChange = vi.fn();
    const view = render(<Probe onChange={onChange} url="https://api.example" />);
    expect(io).toHaveBeenCalledWith('https://api.example/support', expect.objectContaining({ auth: { token: 'tok' } }));
    act(() => handlers.get('SUPPORT_UPDATED')?.({ conversationId: 'c1' }));
    expect(onChange).toHaveBeenCalledWith('c1');
    // Connected: no extra polling.
    act(() => vi.advanceTimersByTime(DESK_POLL_MS * 2));
    expect(onChange).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('reads the desk again every few seconds while the socket is down or not configured', () => {
    const onChange = vi.fn();
    render(<Probe onChange={onChange} url={null} />);
    expect(io).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(DESK_POLL_MS));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('only takes an absolute backend URL', () => {
    expect(supportSocketUrl('https://api.example/')).toBe('https://api.example');
    expect(supportSocketUrl('/api')).toBeNull();
    expect(supportSocketUrl(undefined)).toBeNull();
  });
});
