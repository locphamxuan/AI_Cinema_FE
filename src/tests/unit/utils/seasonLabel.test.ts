import { describe, expect, it } from 'vitest';
import { episodeHeading, episodeOrdinal, episodePlace, isPlaceholderEpisodeTitle, seasonLabel, seasonName } from '@/lib/seasonLabel';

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

describe('episode place', () => {
  const project = (projectType: 'MULTI_SEASON' | 'EPISODIC_SERIES') => ({
    projectType,
    seasons: [
      { id: 's1', seasonNumber: 1, episodes: [{ id: 'a', episodeNumber: 1 }, { id: 'b', episodeNumber: 2 }] },
      { id: 's3', seasonNumber: 3, episodes: [{ id: 'd', episodeNumber: 10 }, { id: 'c', episodeNumber: 9 }] },
    ],
  });

  it('names an episode of a multi-season film by its season and its place in it, not its film-wide number', () => {
    expect(episodePlace(project('MULTI_SEASON'), { id: 'd', seasonId: 's3', episodeNumber: 10 })).toBe('Mùa 3 · Tập 2');
    expect(episodePlace(project('EPISODIC_SERIES'), { id: 'b', seasonId: 's1', episodeNumber: 2 })).toBe('Tập 2');
    expect(episodePlace(project('MULTI_SEASON'), { id: 'x', seasonId: 'gone', episodeNumber: 7 })).toBe('Tập 7');
  });

  it('drops the "Tập 10" placeholder title and keeps a real one', () => {
    expect(isPlaceholderEpisodeTitle('Tập 10')).toBe(true);
    expect(isPlaceholderEpisodeTitle('  ')).toBe(true);
    expect(episodeHeading('Mùa 3 · Tập 2', 'Tập 10')).toBe('Mùa 3 · Tập 2');
    expect(episodeHeading('Mùa 3 · Tập 2', 'Hồi kết')).toBe('Mùa 3 · Tập 2: Hồi kết');
  });
});
