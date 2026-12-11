/** What the platform owes the studios (BE src/modules/platform/finance/commission). Every amount is whole VND. */
import type { FilmFinance } from './finance';

interface Person {
  id: string;
  fullName: string;
}

/** A transfer the Admin made outside the system and recorded. */
export interface StudioPayment {
  id: string;
  amountVnd: number;
  paidOn: string;
  reference: string;
  method: string;
  note: string | null;
  recordedBy?: Person;
}

/** One episode's unlocks since it was published, under the contract that delivered it. */
export interface EpisodeCommission {
  episodeId: string;
  episodeNumber: number;
  episodeTitle: string;
  contractId: string;
  commissionPercent: number;
  unlockCount: number;
  grossVnd: number;
  refundVnd: number;
  netVnd: number;
  commissionVnd: number;
}

/** What one studio earned on one film from episode unlocks, what it was paid, and what is still owed. */
export interface FilmCommission {
  movieId: string;
  movieTitle: string;
  studioId: string;
  studioName: string;
  /** The commissions of the contracts that delivered its episodes, usually one. */
  commissionPercents: number[];
  unlockCount: number;
  grossVnd: number;
  refundVnd: number;
  netVnd: number;
  commissionVnd: number;
  paidVnd: number;
  /** Commission less payments; negative when refunds came after a payment (made up by the next commissions). */
  balanceVnd: number;
  outstandingVnd: number;
  episodes: EpisodeCommission[];
  payments: StudioPayment[];
}

export interface ContractFee {
  id: string;
  round: number;
  createdAt: string;
  /** The signed value of the contract. */
  costVnd: number;
  /** What is owed on it: the signed value, or only what was forfeited once its studio was replaced (BR-59). */
  payableVnd: number;
  replaced: boolean;
  paidVnd: number;
  outstandingVnd: number;
  commissionPercent: number | null;
  studio: { id: string; name: string };
  project: { id: string; movie: { title: string } };
  payments: StudioPayment[];
}

/** A transfer the Admin made outside the system and records. */
export interface PaymentInput {
  amountVnd: number;
  /** YYYY-MM-DD */
  paidOn: string;
  reference: string;
  method?: string;
  note?: string;
}

/** RS-13: the Content Manager's read-only view of a project. */
export interface ProjectFinance {
  film: FilmFinance | null;
  commissions: FilmCommission[];
}
