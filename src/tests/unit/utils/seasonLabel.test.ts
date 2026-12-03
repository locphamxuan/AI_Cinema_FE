import { describe, expect, it } from 'vitest';
import { episodeOrdinal, seasonLabel, seasonName } from '@/lib/seasonLabel';

describe('season labels', () => {
  it('names a season by the film format, never by its episode count', () => {
    expect(seasonName(1, 'MULTI_SEASON')).toBe('Mùa 1');
    expect(seasonName(2, 'MULTI_SEASON')).toBe('Mùa 2');
    expect(seasonName(1, 'FEATURE_FILM')).toBe('Phim trọn bộ');
    expect(seasonName(1, 'EPISODIC_SERIES')).toBe('Danh sách tập');
    expect(seasonName(3, null)).toBe('Mùa 3');
  });

  it('adds the title only when it says more than the name', () => {
    expect(seasonLabel(1, 'MULTI_SEASON', 'Mùa 1')).toBe('Mùa 1');
    expect(seasonLabel(2, 'MULTI_SEASON', 'Phần 2')).toBe('Mùa 2');
    expect(seasonLabel(1, 'MULTI_SEASON', 'Khởi đầu')).toBe('Mùa 1 - Khởi đầu');
    expect(seasonLabel(1, 'MULTI_SEASON', null)).toBe('Mùa 1');
  });

  it('counts an episode within its season', () => {
    const season = { episodes: [{ id: 'b', episodeNumber: 5 }, { id: 'a', episodeNumber: 4 }] };
    expect(episodeOrdinal(season, 'a')).toBe(1);
    expect(episodeOrdinal(season, 'b')).toBe(2);
  });
});
