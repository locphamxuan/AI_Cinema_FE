'use client';

import type { ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateTime, formatVnd } from '@/lib/format';
import { contractNo } from '@/services/contractService';
import { commissionLabel, proposerOf, type Contract, type ContractDocument, type ContractDocumentSide } from '@/types/contract';

/** One titled group of the contract card. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-2.5" aria-label={title}>
      <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h4>
      {children}
    </section>
  );
}

/** Label/value rows; every section of the card shares the same label column so the values line up. */
function Rows({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">{children}</dl>;
}

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">
        <div className="font-medium text-foreground">{children}</div>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </dd>
    </>
  );
}

/** Number, round and dates of the round, with the terms printed on it. */
export function ContractInfo({ contract: c }: { contract: Contract }) {
  return (
    <Section title="Thông tin hợp đồng">
      <Rows>
        <Row label="Số hợp đồng">
          <span className="tabular-nums">{contractNo(c)}</span>
        </Row>
        <Row label="Vòng thương lượng">Vòng {c.round}</Row>
        <Row label="Ngày gửi">{formatDateTime(c.createdAt)}</Row>
        {c.terms && (
          <Row label="Điều khoản">
            <span className="text-xs leading-relaxed font-normal whitespace-pre-line text-muted-foreground">{c.terms}</span>
          </Row>
        )}
      </Rows>
    </Section>
  );
}

/**
 * What the studio earns (owner, 12/12/2026): the value, paid once after the Content Manager approved every episode, and
 * the commission on episode unlocks. Payments are tracked outside the system, so nothing here says what was paid.
 */
export function ContractValue({ contract: c }: { contract: Contract }) {
  const commission = commissionLabel(c) ?? (c.status === 'SENT' ? 'Theo mức mặc định của nền tảng' : null);
  return (
    <Section title="Giá trị & hoa hồng">
      <Rows>
        <Row label="Giá trị hợp đồng" hint="Trả một lần sau khi Quản lý nội dung duyệt đủ các tập.">
          <span className={c.costVnd !== null ? 'text-base font-semibold tabular-nums' : ''}>
            {c.costVnd !== null ? formatVnd(c.costVnd) : 'Bằng ngân sách sản xuất'}
          </span>
        </Row>
        <Row label="Bên đề xuất giá">{proposerOf(c)}</Row>
        {commission && (
          <Row label="Hoa hồng" hint="Tính trên Xu chính thành viên trả để mở khóa tập.">
            {commission}
          </Row>
        )}
      </Rows>
    </Section>
  );
}

function Signature({ side, at, by }: { side: string; at: string | null; by?: string | null }) {
  return (
    <Row label={side} hint={at ? [by, formatDateTime(at)].filter(Boolean).join(' · ') : undefined}>
      <Badge tone={at ? 'emerald' : 'neutral'} dot>
        {at ? 'Đã ký' : 'Chưa ký'}
      </Badge>
    </Row>
  );
}

/** Bên A is AI Cinema (signed by the Content Manager), Bên B the studio. */
export function ContractSignatures({ contract: c }: { contract: Contract }) {
  return (
    <Section title="Chữ ký">
      <Rows>
        <Signature side="Bên A (AI Cinema)" at={c.adminSignedAt} by={c.adminSignedBy?.fullName} />
        <Signature side="Bên B (Hãng phim)" at={c.studioSignedAt} />
      </Rows>
      {c.status === 'SENT' && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Hãng phim ký trên Cổng hãng phim. Giá in sẵn là ngân sách sản xuất; Hãng phim có thể đề xuất giá khác.
        </p>
      )}
    </Section>
  );
}

const DOCUMENT_LABEL: Record<ContractDocumentSide, string> = {
  FINAL: 'Bản hoàn tất (đủ 2 chữ ký)',
  STUDIO: 'Bản Hãng phim đã ký',
  ADMIN: 'Bản AI Cinema đã ký',
};

/** The unsigned contract and every signed copy of the round, as PDF downloads. */
export function ContractFiles({
  documents,
  onTemplate,
  onDocument,
}: {
  documents: ContractDocument[];
  onTemplate: () => void;
  onDocument: (document: ContractDocument) => void;
}) {
  const files = [
    { key: 'template', label: 'Hợp đồng chưa ký (bản Hãng phim nhận)', onClick: onTemplate },
    ...documents.map((doc) => ({ key: doc.id, label: DOCUMENT_LABEL[doc.side], onClick: () => onDocument(doc) })),
  ];
  return (
    <Section title="Tài liệu (PDF)">
      <ul className="flex flex-col items-start gap-1.5">
        {files.map((file) => (
          <li key={file.key} className="max-w-full">
            <Button type="button" variant="secondary" size="sm" className="h-auto min-h-8 max-w-full gap-1.5 py-1 text-left whitespace-normal" onClick={file.onClick}>
              <Download className="size-3.5 shrink-0" aria-hidden="true" />
              {file.label}
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
