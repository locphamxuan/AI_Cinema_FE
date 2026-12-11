/** Contract negotiation of a project's production cost with its studio (AI_Cinema_BE contract). Amounts come as numbers. */
import type { Person } from './production-studio';

export type ContractProposedBy = 'ADMIN' | 'STUDIO';
export type ContractStatus = 'SENT' | 'STUDIO_SIGNED' | 'ADMIN_COUNTERED' | 'SIGNED' | 'SUPERSEDED';
export type ContractDocumentSide = 'ADMIN' | 'STUDIO' | 'FINAL';

export interface ContractDocument {
  id: string;
  side: ContractDocumentSide;
  fileName: string;
  sizeBytes: number;
  checksum: string;
  uploadedById: string | null;
  uploadedAt: string;
}

/**
 * One round of the negotiation: the system sends the studio the contract priced at the production budget when the
 * Content Manager completes the scripts (round 1, AI Cinema's offer); the studio signs it at that price or with a price
 * of its own; the Content Manager signs to agree or, only against a price the studio named, counter-proposes,
 * opening the next round, until one round carries both signatures (SIGNED) - which hands the project off.
 */
export interface Contract {
  id: string;
  projectId: string;
  studioId: string;
  /** The hand-off the signature opened; null until the contract is signed. */
  handoffId: string | null;
  round: number;
  previousId: string | null;
  costVnd: number | null;
  /** The budget ceiling printed on the round, fixed when its first side signed. */
  ceilingVnd?: number | null;
  /**
   * Studio commission on the main Coins spent unlocking the episodes it delivered, % (11/12/2026); null on a template
   * not signed yet and on rounds signed before commissions existed (they earn none).
   */
  commissionPercent?: number | null;
  proposedBy: ContractProposedBy | null;
  status: ContractStatus;
  terms: string;
  adminSignedAt: string | null;
  studioSignedAt: string | null;
  createdAt: string;
  project: { id: string; reviewerId: string; creatorId: string | null; movie: { title: string } };
  studio: { id: string; name: string };
  handoff: { id: string; milestoneStatus: string } | null;
  createdBy: Person;
  adminSignedBy: Person | null;
  /** The signed copies of the round the system rendered (metadata only); the download needs CONTRACT_DOCUMENT_READ. */
  documents?: Omit<ContractDocument, 'uploadedById'>[];
}

/**
 * Owner, 05/12/2026: the template already is AI Cinema's offer at the budget, so the Content Manager proposes another
 * price only against a price the studio named itself (BE studioNamedPrice), never on the template or a signed budget.
 */
export function studioNamedPrice(
  c: Pick<Contract, 'status' | 'proposedBy' | 'round' | 'costVnd' | 'ceilingVnd' | 'commissionPercent'>,
): boolean {
  if (c.status !== 'STUDIO_SIGNED' || c.proposedBy !== 'STUDIO') return false;
  // Rounds before commissions (none) marked an accepted template as the studio's: the same price is no offer.
  const legacy = c.commissionPercent === null || c.commissionPercent === undefined;
  return !(legacy && c.round === 1 && c.costVnd !== null && c.costVnd === c.ceilingVnd);
}

/** What a side signs for on a round: the production cost and the studio's commission (whole %), negotiated together. */
export interface ContractOffer {
  costVnd: number;
  commissionPercent: number;
}

/** "25% doanh thu mở khóa tập", or null on a round with no commission yet. */
export function commissionLabel(c: Pick<Contract, 'commissionPercent'>): string | null {
  if (c.commissionPercent === null || c.commissionPercent === undefined) return null;
  return `${c.commissionPercent}% doanh thu mở khóa tập`;
}

/** Who put the price of a round on the table; the template is AI Cinema's offer at the production budget. */
export function proposerOf(c: Pick<Contract, 'costVnd' | 'proposedBy'>): string {
  if (c.costVnd === null || c.proposedBy === 'ADMIN') return 'AI Cinema (Quản lý nội dung)';
  return 'Hãng phim';
}
