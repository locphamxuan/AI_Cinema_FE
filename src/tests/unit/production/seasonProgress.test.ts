import { describe, expect, it } from 'vitest';
import { seasonProgress } from '@/features/production/lib/seasonProgress';
import type { EpisodeStatus, SeasonStatus } from '@/types/production-enums';
import type { Season } from '@/types/production';

const season = (status: SeasonStatus, episodes: EpisodeStatus[]) =>
  ({ status, episodes: episodes.map((s) => ({ status: s })) }) as unknown as Pick<Season, 'status' | 'episodes'>;

describe('seasonProgress', () => {
  it('keeps draft and revision as stored', () => {
    expect(seasonProgress(season('DRAFT', ['DRAFT'])).label).toBe('Nháp');
    expect(seasonProgress(season('UNDER_REVISION', ['APPROVED'])).label).toBe('Đang sửa tập');
  });

  it('follows the episodes while the studio produces the season', () => {
    expect(seasonProgress(season('IN_PRODUCTION', ['AWAITING_MEDIA'])).label).toBe('Chờ Hãng phim giao');
    expect(seasonProgress(season('IN_PRODUCTION', ['APPROVED', 'PROCESSING'])).label).toBe('Đang duyệt · 1/2 tập đã duyệt');
    expect(seasonProgress(season('IN_PRODUCTION', ['APPROVED', 'COMPLIANCE_PASSED'])).label).toBe('Đủ tập đã duyệt');
    expect(seasonProgress(season('COMPLETED', ['PUBLISHED'])).label).toBe('Đã phát hành');
  });
});
