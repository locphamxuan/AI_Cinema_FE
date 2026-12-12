'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { contractService } from '@/services/contractService';
import { toast } from '@/components/ui/Toast';
import { commissionLabel, studioNamedPrice, type Contract, type ContractOffer } from '@/types/contract';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { CONTRACT_STATUS } from '../../lib/labels';
import { formatVnd } from '@/lib/format';
import { StatusPill } from '@/components/data/ui';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { ContractOfferForm } from './ContractOfferForm';
import { ContractFiles, ContractInfo, ContractSignatures, ContractValue } from './ContractSections';

/**
 * One round of a project's contract negotiation in four groups: the contract, its value and commission, who signed and
 * the PDFs; then the decision of the Content Manager in charge.
 */
export function ContractCard({
  contract: c,
  canDecide = false,
  canDownload = false,
  showCost = true,
  onChanged,
}: {
  contract: Contract;
  /** The Content Manager in charge signs a round the studio signed, and counter-proposes only an offer the studio named. */
  canDecide?: boolean;
  /** Admin and Reviewer may download the signed copies (BE CONTRACT_DOCUMENT_READ). */
  canDownload?: boolean;
  /** The cost of a round; hidden from Creators, who never see production costs. */
  showCost?: boolean;
  onChanged?: () => Promise<unknown>;
}) {
  const [countering, setCountering] = useState(false);
  const [confirming, setConfirming] = useState<'sign' | 'counter' | null>(null);
  const [offer, setOffer] = useState<ContractOffer | null>(null);
  const { busy, run } = useAction({ onStale: onChanged });
  const docs = useResource(canDownload ? `contract-docs:${c.id}` : null, () => contractService.documents(c.id));
  const commission = commissionLabel(c);

  const canSign = canDecide && c.status === 'STUDIO_SIGNED';
  // Owner, 05/12/2026: never on the template (already AI Cinema's offer at the budget), only against the studio's own price.
  const canCounter = canDecide && studioNamedPrice(c);
  const downloadTemplate = async () => {
    if (!(await contractService.downloadTemplate(c))) toast.error('Không tải được hợp đồng', 'Thử lại sau.');
  };
  const download = async (side: 'ADMIN' | 'STUDIO' | 'FINAL', fileName: string) => {
    if (!(await contractService.downloadDocument(c.id, side, fileName))) toast.error('Không tải được bản hợp đồng', 'Thử lại sau.');
  };

  const sign = async () => {
    if (await run(() => contractService.sign(c.id), 'Đã ký, hợp đồng hoàn tất')) {
      setConfirming(null);
      await docs.reload();
      await onChanged?.();
    }
  };
  const counter = async () => {
    if (!offer) return;
    if (await run(() => contractService.counter(c.id, offer), 'Đã gửi đề xuất mới cho Hãng phim')) {
      setConfirming(null);
      setCountering(false);
      setOffer(null);
      await docs.reload();
      await onChanged?.();
    }
  };

  return (
    <li className="overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">Vòng {c.round}</h3>
        <StatusPill {...CONTRACT_STATUS[c.status]} />
      </header>

      <div className="grid gap-x-10 gap-y-6 p-4 lg:grid-cols-2">
        <ContractInfo contract={c} />
        {showCost && <ContractValue contract={c} />}
        <ContractSignatures contract={c} />
        {canDownload && (
          <ContractFiles
            documents={docs.data ?? []}
            onTemplate={() => void downloadTemplate()}
            onDocument={(doc) => void download(doc.side, doc.fileName)}
          />
        )}
      </div>

      {c.status === 'SIGNED' && c.handoff && (
        <p className="border-t border-border bg-success/8 px-4 py-2.5 text-xs text-success">
          Hệ thống đã giao việc cho Hãng phim: dự án đang sản xuất, chờ Hãng phim nộp phim.
        </p>
      )}

      {(canSign || canCounter) && !countering && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-4 py-3">
          <SignatureNote />
          <div className="flex flex-wrap gap-2">
            {canCounter && (
              <Button type="button" size="sm" variant="secondary" onClick={() => setCountering(true)} disabled={busy}>
                Đề xuất giá / hoa hồng khác
              </Button>
            )}
            {canSign && (
              <Button type="button" size="sm" onClick={() => setConfirming('sign')} disabled={busy}>
                Đồng ý và ký
              </Button>
            )}
          </div>
        </footer>
      )}

      {canCounter && countering && (
        <ContractOfferForm
          contract={c}
          busy={busy}
          onCancel={() => setCountering(false)}
          onSubmit={(next) => {
            setOffer(next);
            setConfirming('counter');
          }}
        />
      )}
      <ConfirmModal
        open={confirming === 'counter'}
        title="Ký hợp đồng với đề xuất mới"
        description="Hệ thống tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng vào hợp đồng với giá trị và hoa hồng mới, rồi gửi vòng mới cho Hãng phim trên Cổng hãng phim."
        details={[
          ['Hãng phim', c.studio.name],
          ['Giá trị hiện tại', c.costVnd !== null ? formatVnd(c.costVnd) : 'Bằng ngân sách sản xuất'],
          ['Giá trị mới', offer ? formatVnd(offer.costVnd) : '—'],
          ['Hoa hồng mới', offer ? commissionLabel(offer) : '—'],
        ]}
        consequence="vòng này đóng lại; Hãng phim ký đồng ý hoặc đề xuất giá khác. Không rút lại được chữ ký đã gửi."
        confirmLabel="Ký và gửi đề xuất"
        busy={busy}
        onClose={() => setConfirming(null)}
        onConfirm={() => void counter()}
      />
      <ConfirmModal
        open={confirming === 'sign'}
        title="Đồng ý và ký hợp đồng"
        description="Hệ thống tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng vào ô Bên A của bản hợp đồng Hãng phim đã ký."
        details={[
          ['Hãng phim', c.studio.name],
          ['Vòng', `Vòng ${c.round}`],
          ['Giá trị hợp đồng', c.costVnd !== null ? formatVnd(c.costVnd) : 'Bằng ngân sách sản xuất'],
          ['Hoa hồng', commission ?? 'Theo mức mặc định của nền tảng'],
        ]}
        consequence={`hợp đồng đủ 2 chữ ký, dự án chuyển sang Đang sản xuất và giao việc cho ${c.studio.name}. Giá trị hợp đồng trả một lần sau khi duyệt đủ các tập. Không thể hoàn tác.`}
        confirmLabel="Đồng ý và ký"
        busy={busy}
        onClose={() => setConfirming(null)}
        onConfirm={() => void sign()}
      />
    </li>
  );
}

/** Signing draws AI Cinema's signature image, which the Admin uploads (06/12/2026); the Content Manager keeps none. */
function SignatureNote() {
  return <p className="min-w-0 flex-1 basis-64 text-xs leading-relaxed text-muted-foreground">Khi ký, hệ thống tự ghép ảnh chữ ký AI Cinema trong Cài đặt nền tảng vào ô Bên A của hợp đồng.</p>;
}
