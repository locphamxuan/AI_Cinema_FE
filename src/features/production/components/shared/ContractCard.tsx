'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { MAX_CONTRACT_VND, contractService } from '@/services/contractService';
import { toast } from '@/components/ui/Toast';
import Link from 'next/link';
import { signatureService } from '@/services/signatureService';
import { proposerOf, studioNamedPrice, type Contract } from '@/types/contract';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { CONTRACT_STATUS } from '../../lib/labels';
import { formatDateTime, formatVnd } from '@/lib/format';
import { parseVnd } from '@/lib/vnd';
import { StatusPill } from '@/components/data/ui';
import { ConfirmModal } from '@/components/data/ConfirmModal';

/** One round of a project's contract negotiation: the cost proposed (if any), the terms and who has signed so far. */
export function ContractCard({
  contract: c,
  canDecide = false,
  canDownload = false,
  showCost = true,
  onChanged,
}: {
  contract: Contract;
  /** The Content Manager in charge signs a round the studio signed, and counter-proposes only a price the studio named. */
  canDecide?: boolean;
  /** Admin and Reviewer may download the signed copies (BE CONTRACT_DOCUMENT_READ). */
  canDownload?: boolean;
  /** The cost of a round; hidden from Creators, who never see production costs. */
  showCost?: boolean;
  onChanged?: () => Promise<unknown>;
}) {
  const [countering, setCountering] = useState(false);
  const [confirming, setConfirming] = useState<'sign' | 'counter' | null>(null);
  const [price, setPrice] = useState('');
  const { busy, run } = useAction({ onStale: onChanged });
  const priceVnd = parseVnd(price);
  const docs = useResource(canDownload ? `contract-docs:${c.id}` : null, () => contractService.documents(c.id));
  const priceProblem = !price.trim()
    ? null
    : !(priceVnd > 0)
      ? 'Nhập số tiền dương, là bội số của 1.000 ₫ (ví dụ 120.000.000).'
      : priceVnd > MAX_CONTRACT_VND
        ? `Tối đa ${formatVnd(MAX_CONTRACT_VND)}.`
        : priceVnd === c.costVnd
          ? 'Giá này bằng giá Hãng phim đề xuất; hãy bấm "Đồng ý và ký".'
          : null;

  const canSign = canDecide && c.status === 'STUDIO_SIGNED';
  // Owner, 05/12/2026: never on the template (already AI Cinema's offer at the budget), only against the studio's own price.
  const canCounter = canDecide && studioNamedPrice(c);
  // Signing draws the signature image of the profile (04/12/2026): without one there is nothing to sign with.
  const signature = useResource(canSign || canCounter ? 'account:signature' : null, signatureService.get);
  const hasSignature = signature.data?.hasSignature === true;
  const priceOk = priceVnd > 0 && priceVnd <= MAX_CONTRACT_VND && priceVnd !== c.costVnd;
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
    if (!priceOk) return;
    if (await run(() => contractService.counter(c.id, priceVnd), 'Đã gửi mức giá mới cho Hãng phim')) {
      setConfirming(null);
      setCountering(false);
      setPrice('');
      await docs.reload();
      await onChanged?.();
    }
  };

  return (
    <li className="rounded-xl border border-border bg-muted/60 p-3.5 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground">
          Vòng {c.round} · Hãng phim {c.studio.name} · {formatDateTime(c.createdAt)}
        </p>
        <StatusPill {...CONTRACT_STATUS[c.status]} />
      </div>
      {showCost && (
        <p>
          Bên đề xuất giá: <span className="font-semibold text-foreground">{proposerOf(c)}</span>
          {' · '}Giá:{' '}
          <span className="font-semibold text-foreground">{c.costVnd !== null ? formatVnd(c.costVnd) : 'bằng ngân sách sản xuất'}</span>
        </p>
      )}
      {c.terms && <p className="whitespace-pre-line text-muted-foreground">Điều khoản: {c.terms}</p>}
      <p className="text-muted-foreground">
        {c.studioSignedAt && `Hãng phim ký lúc ${formatDateTime(c.studioSignedAt)}. `}
        {c.adminSignedAt && c.adminSignedBy && `${c.adminSignedBy.fullName} (Quản lý nội dung) ký lúc ${formatDateTime(c.adminSignedAt)}.`}
        {!c.studioSignedAt && !c.adminSignedAt && 'Chưa bên nào ký; chờ Hãng phim ký trên Cổng hãng phim (giá in sẵn là ngân sách sản xuất, Hãng phim được đề xuất giá khác).'}
      </p>
      {c.status === 'SIGNED' && c.handoff && (
        <p className="text-success">Đã tự động giao việc cho Hãng phim: dự án vào sản xuất, các tập chờ Hãng phim nộp phim.</p>
      )}

      {canDownload && (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border">
          <span className="text-muted-foreground font-medium">Bản hợp đồng (cùng mẫu):</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-6 text-[11px] px-2 flex items-center gap-1"
            onClick={() => void downloadTemplate()}
          >
            Hợp đồng chưa ký (bản Hãng phim nhận)
          </Button>
          {docs.data?.map((doc) => (
            <Button
              key={doc.id}
              type="button"
              variant="secondary"
              size="sm"
              className="h-6 text-[11px] px-2 flex items-center gap-1"
              onClick={() => void download(doc.side, doc.fileName)}
            >
              {doc.side === 'FINAL' ? 'Bản hoàn tất (đủ 2 chữ ký)' : doc.side === 'STUDIO' ? 'Bản Hãng phim đã ký' : 'Bản AI Cinema ký'}
            </Button>
          ))}
        </div>
      )}

      {(canSign || canCounter) && !countering && (
        <div className="space-y-2.5 border-t border-border pt-2.5">
          <SignatureNote loaded={Boolean(signature.data)} hasSignature={hasSignature} />
          <div className="flex flex-wrap gap-2">
            {canSign && (
              <Button
                type="button"
                size="sm"
                onClick={() => setConfirming('sign')}
                disabled={busy || !hasSignature}
              >
                Đồng ý và ký
              </Button>
            )}
            {canCounter && (
              <Button type="button" size="sm" variant="secondary" onClick={() => setCountering(true)} disabled={busy}>
                Đề xuất giá khác
              </Button>
            )}
          </div>
        </div>
      )}

      {canCounter && countering && (
        <div className="space-y-2.5 border-t border-border pt-2.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Giá mới (₫)" hint="Bội số của 1.000 ₫." error={priceProblem}>
              <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={fieldInputClass} aria-label="Giá mới" />
            </FormField>
          </div>
          <SignatureNote loaded={Boolean(signature.data)} hasSignature={hasSignature} />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => setCountering(false)} disabled={busy}>
              Huỷ
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setConfirming('counter')}
              disabled={busy || !priceOk || !hasSignature}
            >
              Gửi giá cho Hãng phim
            </Button>
          </div>
        </div>
      )}
      <ConfirmModal
        open={confirming === 'counter'}
        title="Ký hợp đồng với giá mới"
        description="Hệ thống tự ghép ảnh chữ ký trong hồ sơ của bạn vào hợp đồng với giá mới và gửi vòng mới cho Hãng phim trên Cổng hãng phim."
        details={[
          ['Hãng phim', c.studio.name],
          ['Giá hiện tại', c.costVnd !== null ? formatVnd(c.costVnd) : 'Ngân sách tối đa'],
          ['Giá mới', formatVnd(priceVnd)],
        ]}
        consequence="vòng này khép lại; Hãng phim ký đồng ý hoặc trả giá khác. Chữ ký đã gửi không rút lại được."
        confirmLabel="Ký và gửi giá"
        busy={busy}
        onClose={() => setConfirming(null)}
        onConfirm={() => void counter()}
      />
      <ConfirmModal
        open={confirming === 'sign'}
        title="Đồng ý giá và ký hợp đồng"
        description="Hệ thống tự ghép ảnh chữ ký trong hồ sơ của bạn vào ô Bên A của bản hợp đồng Hãng phim đã ký."
        details={[
          ['Hãng phim', c.studio.name],
          ['Vòng', `Vòng ${c.round}`],
          ['Giá ký', c.costVnd !== null ? formatVnd(c.costVnd) : 'Ngân sách tối đa'],
        ]}
        consequence={`hợp đồng đủ 2 chữ ký, dự án chuyển sang Đang sản xuất và tự động giao việc cho ${c.studio.name} với phí bằng giá ký. Không thể hoàn tác.`}
        confirmLabel="Đồng ý và ký"
        busy={busy}
        onClose={() => setConfirming(null)}
        onConfirm={() => void sign()}
      />
    </li>
  );
}

/** Signing draws the profile signature image; this says which one, or where to add it first. */
function SignatureNote({ loaded, hasSignature }: { loaded: boolean; hasSignature: boolean }) {
  if (!loaded) return null;
  return hasSignature ? (
    <p className="text-muted-foreground">Khi ký, hệ thống tự ghép ảnh chữ ký trong hồ sơ của bạn vào hợp đồng.</p>
  ) : (
    <p className="text-warning">
      Bạn chưa có ảnh chữ ký.{' '}
      <Link href="/manager/profile" className="font-medium underline underline-offset-2">
        Tải ảnh chữ ký trong Hồ sơ
      </Link>{' '}
      trước khi ký.
    </p>
  );
}
