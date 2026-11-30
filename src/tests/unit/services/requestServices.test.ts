import { afterEach, describe, expect, it, vi } from 'vitest';
import { notificationService } from '@/services/notificationService';
import { studioService } from '@/services/studioService';
import { fakeResponse } from '@/tests/support/fakeResponse';

function stubFetch() {
  const fetchMock = vi.fn().mockResolvedValue(fakeResponse({}));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const call = (fetchMock: ReturnType<typeof stubFetch>, i = 0) => {
  const [url, init] = fetchMock.mock.calls[i] as [string, RequestInit];
  return { url: new URL(url, 'http://x'), init };
};
const fields = (init: RequestInit) => Object.fromEntries((init.body as FormData).entries());

describe('request services', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends a studio change with the fee and only the studio fields that are given', async () => {
    const fetchMock = stubFetch();
    await studioService.changeStudio('m1', { studioId: 's2', reason: 'Trễ hạn', offeredFeeVnd: 90_000_000, forfeitedVnd: 0 });
    const { url, init } = call(fetchMock);
    expect(url.pathname).toBe('/api/projects/m1/studio-change');
    expect(fields(init)).toEqual({ studioId: 's2', reason: 'Trễ hạn', offeredFeeVnd: '90000000' });
  });

  it('lists the studio catalog, optionally only the active ones', async () => {
    const fetchMock = stubFetch();
    await studioService.list();
    await studioService.list(true);
    expect(call(fetchMock).url.search).toBe('');
    expect(call(fetchMock, 1).url.search).toBe('?active=true');
  });

  it('filters notifications by type and unread state', async () => {
    const fetchMock = stubFetch();
    await notificationService.listByTypes(['SCRIPT_SUBMITTED', 'CONTRACT_SIGNED'], 2, 15, true);
    await notificationService.listByTypes([]);
    const params = call(fetchMock).url.searchParams;
    expect(params.get('filter.type')).toBe('$in:SCRIPT_SUBMITTED,CONTRACT_SIGNED');
    expect(params.get('filter.readAt')).toBe('$null');
    expect(params.get('page')).toBe('2');
    expect(call(fetchMock, 1).url.searchParams.has('filter.type')).toBe(false);
  });

  it('reads the unread count and marks notifications read', async () => {
    const fetchMock = stubFetch();
    await notificationService.getUnreadCount();
    await notificationService.markRead('n1');
    await notificationService.markAllRead();
    expect(fetchMock.mock.calls.map(([url, init]) => `${init.method} ${new URL(url, 'http://x').pathname}`)).toEqual([
      'GET /api/notifications/unread-count',
      'PATCH /api/notifications/n1/read',
      'PATCH /api/notifications/read-all',
    ]);
  });
});
