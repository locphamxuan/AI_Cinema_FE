import { describe, expect, it } from 'vitest';
import { seasonProgress, unfinishedEpisodes } from '@/features/production/lib/seasonProgress';
import type { EpisodeStatus, SeasonStatus } from '@/types/production-enums';
import type { Season } from '@/types/production';

const season = (status: SeasonStatus, episodes: EpisodeStatus[]) =>
  ({ status, episodes: episodes.map((s) => ({ status: s })) }) as unknown as Pick<Season, 'status' | 'episodes'>;

describe('seasonProgress', () => {
  it('keeps draft and revision as stored', () => {
    expect(seasonProgress(season('DRAFT', ['DRAFT'])).label).toBe('Đang lên kế hoạch');
    expect(seasonProgress(season('UNDER_REVISION', ['APPROVED'])).label).toBe('Đang sửa tập');
  });

  it('follows the episodes while the studio produces the season', () => {
    expect(seasonProgress(season('IN_PRODUCTION', ['AWAITING_MEDIA'])).label).toBe('Chờ Hãng phim giao');
    expect(seasonProgress(season('IN_PRODUCTION', ['APPROVED', 'PROCESSING'])).label).toBe('Đang duyệt · 1/2 tập đã duyệt');
    expect(seasonProgress(season('IN_PRODUCTION', ['APPROVED', 'COMPLIANCE_PASSED'])).label).toBe('Đủ tập đã duyệt');
    expect(seasonProgress(season('COMPLETED', ['PUBLISHED'])).label).toBe('Đã phát hành');
  });

  it('lists the other episodes that still hold a release back', () => {
    const seasons = [
      { seasonNumber: 1, episodes: [{ id: 'a', status: 'COMPLIANCE_PASSED', finalConfirmedAt: null }, { id: 'b', status: 'PUBLISHED' }] },
      { seasonNumber: 2, episodes: [{ id: 'c', status: 'PROCESSING' }, { id: 'd', status: 'COMPLIANCE_PASSED', finalConfirmedAt: '2026-12-03' }] },
    ] as unknown as Parameters<typeof unfinishedEpisodes>[0];
    expect(unfinishedEpisodes(seasons, 'd', (n) => `Mùa ${n}`)).toEqual(['Mùa 1 · Tập 1', 'Mùa 2 · Tập 1']);
    expect(unfinishedEpisodes(seasons.slice(0, 1).map((s) => ({ ...s, episodes: s.episodes.slice(1) })), 'b', (n) => `Mùa ${n}`)).toEqual([]);
  });
});
