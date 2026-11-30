/** Production cost of a movie in VND (AI_Cinema_BE production-cost, cost-request). Amounts come as numbers. */
import type { Person } from './production-studio';

export type CostEntryType = 'BUDGET' | 'ADDITIONAL' | 'CORRECTION';

/** Budget = sum of the entries; committed = fees studios hold; remaining = what a new fee may still use. */
export interface CostSummary {
  budgetVnd: number;
  committedVnd: number;
  remainingVnd: number;
}

export interface CostEntry {
  id: string;
  entryType: CostEntryType;
  amountVnd: number;
  reason: string | null;
  createdAt: string;
  createdBy: Person;
  request: { id: string; requestedVnd: number; studioQuoteVnd: number | null } | null;
}

export interface CostLedger extends CostSummary {
  entries: CostEntry[];
}
