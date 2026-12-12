'use client';

import { episodeHeading } from '@/lib/seasonLabel';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { productionService } from '@/services/productionService';
import type { Episode } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { formatDateTime } from '@/lib/format';
import { Panel, TextPromptModal } from '@/components/data/ui';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { isIn } from '../../lib/capabilities';

/** The statuses an episode reaches only after its version passed the four compliance checks. */
const AFTER_COMPLIANCE = ['COMPLIANCE_PASSED', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED'] as const;

/** Where the episode stands on the way to the Final Film, in words. */
function stateOf(episode: Episode): string {
  if (episode.status !== 'COMPLIANCE_PASSED') {
    return episode.finalConfirmedAt ? `Đã xác nhận Phim bản cuối lúc ${formatDateTime(episode.finalConfirmedAt)}.` : 'Phim bản cuối của tập đã được phát hành.';
  }
  if (episode.finalConfirmedAt) return `Đã xác nhận Phim bản cuối lúc ${formatDateTime(episode.finalConfirmedAt)}; chờ đặt giá Xu và phát hành.`;
  return 'Đã đạt kiểm tra tuân thủ; xác nhận Phim bản cuối để đặt giá Xu và phát hành.';
}

/**
 * MF-1 §5–6 (2026-11-28): the Content Manager in charge confirms the checked and labeled version as the Final Film,
 * then publishes it (Publish panel) or sends it back with a reason, and asks the studio for changes on the review
 * sheet, which clears the confirmation.
 */
export function FinalFilmPanel({
  episode,
  heading = episodeHeading(`Tập ${episode.episodeNumber}`, episode.title),
  canConfirm,
  canSendBack,
  poster,
  onChanged,
}: {
  episode: Episode;
  /** How the episode is named on this screen ("Mùa 3 · Tập 2: …"); defaults to its film-wide number. */
  heading?: string;
  /** The Content Manager in charge while the studio works. */
  canConfirm: boolean;
  /** The Content Manager in charge (episode:publish). */
  canSendBack: boolean;
  /** Whether the movie has its poster, and whether the studio sent one: the Content Manager checks it before confirming. */
  poster?: { set: boolean; fromStudio: boolean };
  onChanged: () => Promise<void>;
}) {
  const [sendingBack, setSendingBack] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useAction({ onStale: onChanged });
  const checked = episode.status === 'COMPLIANCE_PASSED';
  // The card shows once the version passed the legal check (owner, 04/12/2026); before that there is nothing to confirm.
  if (!isIn(episode.status, AFTER_COMPLIANCE)) return null;
  const confirmable = canConfirm && checked && !episode.finalConfirmedAt;
  const returnable = canSendBack && checked && !!episode.finalConfirmedAt;

  const confirm = async () => {
    if (await run(() => productionService.confirmFinalFilm(episode.id), 'Đã xác nhận Phim bản cuối')) {
      setConfirming(false);
      await onChanged();
    }
  };
  const sendBack = async (reason: string) => {
    if (await run(() => productionService.rejectFinalFilm(episode.id, reason), 'Đã trả lại Phim bản cuối')) {
      setSendingBack(false);
      await onChanged();
    }
  };

  return (
    <Panel title="Phim bản cuối" description={stateOf(episode)}>
      <div className="space-y-3 text-xs">
        {episode.finalRejectionNote && !episode.finalConfirmedAt && (
          <p role="note" className="rounded-lg border border-destructive/25 bg-destructive/10 p-2.5 text-destructive">
            <span className="font-semibold">Phim bản cuối bị trả lại:</span> {episode.finalRejectionNote}
            {canConfirm && ' - yêu cầu Hãng phim sửa ở phiếu duyệt (Yêu cầu sửa), rồi xác nhận lại bản mới.'}
          </p>
        )}
        {confirmable && poster && !poster.set && (
          <p role="note" className="rounded-lg border border-warning/25 bg-warning/10 p-2.5 text-warning">
            Phim chưa có ảnh bìa.{' '}
            {poster.fromStudio
              ? 'Hãng phim đã nộp poster: tải về ở tab Tổng quan, kiểm tra rồi đặt làm ảnh bìa trước khi xác nhận.'
              : 'Hãng phim chưa nộp poster: nhắc Hãng phim nộp hoặc tự tải ảnh bìa lên ở tab Tổng quan trước khi xác nhận.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {confirmable && (
            <Button size="sm" variant="success" disabled={busy} onClick={() => setConfirming(true)}>
              Xác nhận Phim bản cuối
            </Button>
          )}
          {returnable && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => setSendingBack(true)}>
              Trả lại Phim bản cuối
            </Button>
          )}
        </div>
      </div>
      <ConfirmModal
        open={confirming}
        title="Xác nhận Phim bản cuối"
        description="Bản đã duyệt, đã gắn nhãn AI và đã đạt kiểm tra tuân thủ của tập này trở thành Phim bản cuối."
        details={[
          ['Tập', heading],
          ['Trạng thái mới', 'Phim bản cuối chờ phát hành'],
          ...(poster ? [['Ảnh bìa', poster.set ? 'Đã có' : 'Chưa có'] as [string, string]] : []),
        ]}
        consequence="tập chuyển sang đặt giá Xu, cấu hình tập miễn phí và phát hành."
        confirmLabel="Xác nhận Phim bản cuối"
        busy={busy}
        onClose={() => setConfirming(false)}
        onConfirm={() => void confirm()}
      />
      <TextPromptModal
        open={sendingBack}
        title="Trả lại Phim bản cuối"
        subtitle={heading}
        label="Lý do (dùng để yêu cầu Hãng phim sửa)"
        confirmLabel="Trả lại"
        danger
        busy={busy}
        onClose={() => setSendingBack(false)}
        onConfirm={sendBack}
      />
    </Panel>
  );
}
