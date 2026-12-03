import { vi } from 'vitest';
import type { ProjectDetail } from '@/types/production';
import { fakeResponse } from './fakeResponse';

const person = (id: string, fullName: string) => ({ id, fullName, email: `${id}@x.vn` });

export function project(overrides: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: 'm1',
    projectType: 'MULTI_SEASON',
    title: 'Mưa Sài Gòn',
    ideaDescription: 'Một câu chuyện tình cảm giữa mùa mưa Sài Gòn.',
    synopsis: null,
    ageRating: null,
    releaseYear: null,
    status: 'DRAFT',
    posterUrl: null,
    managerId: 'manager-id',
    manager: person('manager-id', 'Manager Một'),
    studio: null,
    cancelReason: null,
    handedOffAt: null,
    completedAt: null,
    cancelledAt: null,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    genres: [{ id: 'g1', name: 'Tình cảm' }],
    seasons: [
      {
        id: 's1',
        seasonNumber: 1,
        title: 'Mùa 1',
        status: 'DRAFT',
        releaseStartDate: '2027-01-01T00:00:00.000Z',
        episodes: [
          {
            id: 'e1',
            movieId: 'm1',
            seasonId: 's1',
            episodeNumber: 1,
            title: 'Cơn mưa đầu',
            script: null,
            thumbnailUrl: null,
            status: 'DRAFT',
            targetDurationSeconds: 1200,
            deliveryDeadline: '2026-12-31T00:00:00.000Z',
            dueDate: null,
            approvedMediaAssetId: null,
            coinPrice: null,
            finalConfirmedAt: null,
            finalConfirmedById: null,
            finalRejectionNote: null,
            revisionStartedAt: null,
            createdAt: '2026-10-01T00:00:00.000Z',
            updatedAt: '2026-10-01T00:00:00.000Z',
            mediaAssets: [],
          },
        ],
      },
    ],
    ideaFiles: [],
    studioHandoffs: [],
    cost: { budgetVnd: 100_000_000, committedVnd: 0, remainingVnd: 100_000_000 },
    revision: { episodeCount: 0, bySeason: [] },
    ...overrides,
  };
}

/** Answers each API path with the given body; anything else is an empty list. */
export function routeFetch(routes: Record<string, unknown>) {
  const calls: { path: string; search: URLSearchParams }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const parsed = new URL(url, 'http://x');
      const path = parsed.pathname.replace(/^\/api/, '');
      calls.push({ path, search: parsed.searchParams });
      const body = path in routes ? routes[path] : [];
      return fakeResponse(body);
    }),
  );
  return calls;
}
