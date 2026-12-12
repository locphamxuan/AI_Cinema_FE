'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { useAction } from '@/hooks/useAction';
import { productionService } from '@/services/productionService';
import type { Episode } from '@/types/production';
import { RELEASING_PROJECT, isIn } from '../../lib/capabilities';
import { useProject } from './ProjectContext';

/** Episodes that no longer hold a release back (BE release-gate): confirmed, scheduled, out, or taken down. */
const DONE: Episode['status'][] = ['COMPLIANCE_PASSED', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED'];

const isDone = (e: Episode) => isIn(e.status, DONE) && (e.status !== 'COMPLIANCE_PASSED' || !!e.finalConfirmedAt);
const isWaiting = (e: Episode) => e.status === 'COMPLIANCE_PASSED' && !!e.finalConfirmedAt;
const isPriced = (e: Episode) => e.coinPrice !== null;

/**
 * "Phát hành tất cả" (owner, 05/12/2026): once every episode is reviewed and confirmed as its Final Film, the
 * Content Manager releases all of them at once instead of one by one (POST /projects/:id/publications).
 */
export function ReleaseAllPanel() {
  const { project, caps, reload } = useProject();
  const [confirming, setConfirming] = useState(false);
  const { busy, run } = useAction({ onStale: reload });
  const episodes = project.seasons.flatMap((s) => s.episodes);
  const waiting = episodes.filter(isWaiting);
  if (!caps.publish || !isIn(project.status, RELEASING_PROJECT) || !waiting.length || !episodes.every(isDone)) return null;
  const unpriced = waiting.filter((e) => !isPriced(e));

  const releaseAll = async () => {
    if (await run(() => productionService.publishAll(project.id), `Đã phát hành ${waiting.length} tập`)) {
      setConfirming(false);
      await reload();
    }
  };

  return (
    <section aria-label="Phát hành tất cả" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-success/30 bg-success/10 px-4 py-3">
      <div className="text-sm">
        <p className="font-semibold text-foreground">Đã duyệt xong toàn bộ: {waiting.length} tập là Phim bản cuối chờ phát hành.</p>
        {unpriced.length > 0 && (
          <p className="text-muted-foreground">Còn {unpriced.length} tập chưa đặt giá Xu hoặc chọn miễn phí; đặt xong mới phát hành tất cả được.</p>
        )}
      </div>
      <Button size="sm" onClick={() => setConfirming(true)} disabled={unpriced.length > 0}>
        Phát hành tất cả
      </Button>
      <ConfirmModal
        open={confirming}
        title="Phát hành tất cả"
        description={`${waiting.length} tập sẽ hiện với thành viên trên ứng dụng ngay bây giờ.`}
        details={[['Số tập phát hành', String(waiting.length)]]}
        consequence="thành viên được báo phim đã phát hành; tập đã hẹn giờ vẫn giữ giờ đã hẹn."
        confirmLabel="Phát hành tất cả"
        busy={busy}
        onClose={() => setConfirming(false)}
        onConfirm={() => void releaseAll()}
      />
    </section>
  );
}
