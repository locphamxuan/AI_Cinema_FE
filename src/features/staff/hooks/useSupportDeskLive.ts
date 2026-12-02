'use client';

import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { authSession } from '@/lib/authSession';

/** Event the backend sends to the support desk when a case changes (SupportRealtimeGateway). */
export const SUPPORT_UPDATED_EVENT = 'SUPPORT_UPDATED';
/** Fallback reading of the desk while the socket is down or not configured. */
export const DESK_POLL_MS = 5_000;

/** Backend origin of the socket (the REST calls go through the /api rewrite, which cannot carry a websocket). */
export function supportSocketUrl(configured = process.env.NEXT_PUBLIC_SOCKET_URL): string | null {
  const url = configured?.trim().replace(/\/+$/, '');
  return url && /^https?:\/\//.test(url) ? url : null;
}

/**
 * Keeps the Staff desk live: a member's message, a request for Staff or another Staff member's action reaches the
 * open desk at once through the `support` socket, and `onChange` reads the case and the queue again. While the socket
 * is not connected the desk reads them again every few seconds instead, and never while the tab is hidden.
 */
export function useSupportDeskLive(onChange: (conversationId: string | null) => void, url = supportSocketUrl()) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    let socket: Socket | null = null;
    const token = authSession.read()?.accessToken;
    if (url && token) {
      socket = io(`${url}/support`, { transports: ['websocket'], auth: { token } });
      socket.on(SUPPORT_UPDATED_EVENT, (event: { conversationId?: string }) => latest.current(event?.conversationId ?? null));
      // Whatever changed while the socket was away is read again on reconnect.
      socket.io.on('reconnect', () => latest.current(null));
    }
    const timer = setInterval(() => {
      if (socket?.connected || document.visibilityState === 'hidden') return;
      latest.current(null);
    }, DESK_POLL_MS);
    return () => {
      clearInterval(timer);
      socket?.disconnect();
    };
  }, [url]);
}
