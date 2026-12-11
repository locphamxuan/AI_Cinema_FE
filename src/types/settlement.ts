/** Studio revenue sharing (BE src/modules/platform/finance/settlement). Every amount is whole VND. */

export type SettlementPeriodStatus = 'DRAFT' | 'FINALIZED';
export type StatementStatus = 'DRAFT' | 'FINALIZED' | 'ACKNOWLEDGED' | 'DISPUTED';
export type PaymentStatus = 'NOTHING_DUE' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'ON_HOLD';
export type AdjustmentKind = 'MANUAL' | 'CARRY_OVER' | 'SVOD_RECALCULATION';
export type RevenueSource = 'SVOD' | 'TVOD';

interface Person {
  id: string;
  fullName: string;
}

export interface SettlementPeriod {
  /** "YYYY-MM", a month in Vietnam. */
  period: string;
  status: SettlementPeriodStatus;
  calculatedAt: string;
  finalizedAt: string | null;
  finalizedBy: Person | null;
  statements: number;
  totalDueVnd: number;
  paidVnd: number;
}

export interface SettlementOverview {
  /** The running month: it is settled once it is over. */
  currentPeriod: string;
  periods: SettlementPeriod[];
}

export interface StatementSummary {
  id: string;
  number: string;
  period: string;
  status: StatementStatus;
  svodShareVnd: number;
  tvodShareVnd: number;
  adjustmentVnd: number;
  totalDueVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  paymentStatus: PaymentStatus;
  finalizedAt: string | null;
  /** The last day the studio may acknowledge or dispute; after it the statement is acknowledged. */
  acknowledgeBy: string | null;
  acknowledgedAt: string | null;
  studio?: { id: string; name: string };
  _count?: { disputes: number };
}

export interface StatementLine {
  id: string;
  source: RevenueSource;
  grossVnd: number;
  refundVnd: number;
  netVnd: number;
  sharePercent: number;
  studioShareVnd: number;
  unlockCount: number | null;
  watchSeconds: number | null;
  totalWatchSeconds: number | null;
  movieShareVnd: number | null;
  movie: { id: string; title: string };
  episode: { id: string; episodeNumber: number; title: string } | null;
  contract: { id: string; contractNo: string };
}

export interface StatementAdjustment {
  id: string;
  kind: AdjustmentKind;
  amountVnd: number;
  reason: string;
  createdAt: string;
  createdBy: Person | null;
  sourceStatement: { id: string; number: string; period: string } | null;
}

export interface StudioPayment {
  id: string;
  amountVnd: number;
  paidOn: string;
  reference: string;
  method: string;
  note: string | null;
  recordedBy?: Person;
}

export interface StatementDispute {
  id: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED';
  response: string | null;
  createdAt: string;
  resolvedAt: string | null;
  raisedBy: Person;
  resolvedBy: Person | null;
}

export interface StatementDetail extends StatementSummary {
  studio: { id: string; name: string };
  acknowledgedBy: Person | null;
  lines: StatementLine[];
  adjustments: StatementAdjustment[];
  payments: StudioPayment[];
  disputes: StatementDispute[];
}

export interface ContractFee {
  id: string;
  round: number;
  createdAt: string;
  costVnd: number;
  paidVnd: number;
  outstandingVnd: number;
  svodSharePercent: number | null;
  tvodSharePercent: number | null;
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

export interface AdjustmentInput {
  studioId: string;
  amountVnd: number;
  reason: string;
}

/** RS-13: the Content Manager's read-only view of a project. */
export interface ProjectFinance {
  film: import('./finance').FilmFinance | null;
  months: {
    period: string;
    statementNumber: string;
    status: StatementStatus;
    studioName: string;
    svodNetVnd: number;
    tvodNetVnd: number;
    studioShareVnd: number;
  }[];
}
