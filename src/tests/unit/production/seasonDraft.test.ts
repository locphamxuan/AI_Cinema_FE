import { describe, expect, it } from 'vitest';
import { emptyEpisode } from '@/features/production/components/shared/EpisodeRowsEditor';
import {
  emptySeason,
  seasonValid,
  toSeasonInput,
  type SeasonDraft,
} from '@/features/production/components/shared/SeasonDraftEditor';
import { addDays } from '@/lib/format';
import { getTodayDateString } from '@/lib/dateUtils';

const today = getTodayDateString();

const season = (patch: Partial<SeasonDraft> = {}): SeasonDraft => ({
  ...emptySeason(1),
  episodes: [{ ...emptyEpisode(1), deadline: addDays(today, 10) }],
  ...patch,
});

describe('season draft (BR-37, BR-60)', () => {
  it('needs episodes with a deadline', () => {
    expect(seasonValid(season())).toBe(true);
    expect(seasonValid(season({ episodes: [emptyEpisode(1)] }))).toBe(false);
  });

  it('numbers a new season from episode 1', () => {
    expect(emptySeason(2).episodes[0].title).toBe('Tập 1');
  });

  it('sends the release day and every episode to the API, never a Token price', () => {
    const input = toSeasonInput(
      season({ title: ' Mùa 1 ', releaseDate: addDays(today, 20), episodes: [{ ...emptyEpisode(1), minutes: 15, deadline: addDays(today, 10) }] }),
    );
    expect(input).toMatchObject({
      title: 'Mùa 1',
      releaseStartDate: addDays(today, 20),
      episodes: [{ targetDurationSeconds: 900, deliveryDeadline: addDays(today, 10) }],
    });
    expect(input).not.toHaveProperty('releaseEndDate');
    expect(input).not.toHaveProperty('episodeProductionCost');
  });
});
