'use client';

import { getTodayDateString } from '@/lib/dateUtils';
import type { Episode } from '@/types/production';
import { toDateInput } from '@/lib/format';

/** The Reviewer's deadline of an episode is usable for the studio: set, and not already past. */
export function deadlineUsable(episode: Pick<Episode, 'deliveryDeadline'>): boolean {
  const deadline = toDateInput(episode.deliveryDeadline);
  return !!deadline && deadline >= getTodayDateString();
}

