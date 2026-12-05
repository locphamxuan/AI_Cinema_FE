'use client';

import { episodeHeading } from '@/lib/seasonLabel';
import { useState } from 'react';
import { CoinPriceForm } from '../shared/CoinPriceForm';

import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { productionService } from '@/services/productionService';
import type { Episode, MovieStatus, Publication } from '@/types/production';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { EDITABLE_PROJECT, RELEASABLE_EPISODE, RELEASING_PROJECT, isIn } from '../../lib/capabilities';
import { UNPUBLISH_MODE, UNPUBLISH_REASON } from '../../lib/labels';
import { formatDateTime, formatNumber, localDateTimeToIso } from '@/lib/format';
import { Empty, Panel } from '@/components/data/ui';
import { ConfirmModal } from '@/components/data/ConfirmModal';
import { UnpublishModal } from './UnpublishModal';

/** The highest Coin price the API accepts for one episode (SetCoinPriceRequestDto). */

/**
 * Steps 12–16: the Content Manager in charge sets the Coin price inside the Admin's range (BR-29, BR-47; the API
 * answers 400 PRICE_OUT_OF_RANGE otherwise) and the free flags (BR-03/19), releases the Final Film now or on a
 * schedule once it was confirmed, and takes an episode down (BR-52, BR-56).
 */
export function PublishPanel({
  episode,
  heading = episodeHeading(`Tập ${episode.episodeNumber}`, episode.title),
  projectStatus,
  canPrice: mayPrice,
  canPublish,
  unfinished = [],
  onChanged,
}: {
  episode: Episode;
  /** How the episode is named on this screen ("Mùa 3 · Tập 2: …"); defaults to its film-wide number. */
  heading?: string;
  projectStatus: MovieStatus;
  /** The Content Manager in charge (episode:price). */
  canPrice: boolean;
  /** The Content Manager in charge (episode:publish). */
  canPublish: boolean;
  /** Other episodes of the project still unfinished: nothing is released before they are done (03/12/2026). */
  unfinished?: string[];
  onChanged: () => Promise<void>;
}) {
  const publications = useResource(`publications:${episode.id}:${episode.status}`, () => productionService.listPublications(episode.id));
  const settings = useResource(mayPrice ? 'settings' : null, productionService.getPlatformSettings);
  const [scheduleAt, setScheduleAt] = useState('');
  const [takingDown, setTakingDown] = useState<Publication | null>(null);
  const [confirming, setConfirming] = useState<'now' | 'schedule' | null>(null);
  const refresh = () => Promise.all([publications.reload(), onChanged()]).then(() => undefined);
  const { busy, run } = useAction({ onStale: refresh });

  const min = settings.data?.episodeCoinPriceMin;
  const max = settings.data?.episodeCoinPriceMax;
  const canPrice = mayPrice && isIn(projectStatus, EDITABLE_PROJECT);
  const canRelease = canPublish && isIn(projectStatus, RELEASING_PROJECT) && isIn(episode.status, RELEASABLE_EPISODE);
  // A freshly checked version needs its Final Film confirmation; a re-release does not (BE publication.service).
  const awaitingFinal = episode.status === 'COMPLIANCE_PASSED' && !episode.finalConfirmedAt;
  const releaseBlocked = episode.coinPrice === null || awaitingFinal || unfinished.length > 0;
  const active = publications.data?.find((p) => !p.unpublishedAt);

  // Free for members means no price (owner, 2026-12-01); the form saves it only when its button is pressed.
  const saveFree = async () => {
    const done = await run(() => productionService.setAccessFlags(episode.id, { isFreeForMember: true }), 'Tập miễn phí cho thành viên');
    if (done) await onChanged();
    return !!done;
  };

  const savePrice = async (coinPrice: number) => {
    const done = await run(() => productionService.setCoinPrice(episode.id, coinPrice), 'Đã lưu giá Xu');
    if (done) await onChanged();
    return !!done;
  };

  const publish = async (scheduled: boolean) => {
    setConfirming(null);
    const done = await run(
      () => productionService.publish(episode.id, scheduled ? localDateTimeToIso(scheduleAt) : undefined),
      scheduled ? 'Đã lên lịch phát hành' : 'Tập đã phát hành',
    );
    if (done) {
      setScheduleAt('');
      await refresh();
    }
  };

  return (
    <Panel
      title="Định giá & phát hành"
      description="Quản lý nội dung phụ trách đặt giá Xu trong khoảng Quản trị viên cho phép và quyền xem miễn phí, rồi phát hành Phim bản cuối đã xác nhận và có giá Xu."
    >
      <div className="space-y-5 text-xs">
        {canPrice ? (
          <div className="space-y-2">
            <CoinPriceForm
              key={`${episode.coinPrice}:${episode.isFreeForMember}`}
              episode={episode}
              released={isIn(episode.status, ['PUBLISHED', 'SCHEDULED'])}
              range={min !== undefined && max !== undefined ? { min, max } : undefined}
              busy={busy}
              onSavePrice={savePrice}
              onSaveFree={saveFree}
            />
            <p className="text-[11px] text-muted-foreground">
              Có tick: mọi thành viên xem miễn phí, không cần giá Xu. Không tick: nhập giá Xu; thành viên mua tập
              bằng Xu hoặc xem bằng gói tháng. Tập đã phát hành đổi giá bằng nút Cập nhật giá Xu.
            </p>
          </div>
        ) : (
          <div className="space-y-1 text-muted-foreground">
            <p>Giá Xu: {episode.isFreeForMember ? 'Miễn phí' : formatNumber(episode.coinPrice)}</p>
            {episode.isFreeForMember && <p className="text-muted-foreground">Miễn phí cho thành viên chưa mua gói</p>}
          </div>
        )}

        {canRelease && (
          <div className="space-y-2 rounded-xl border border-primary/25 p-3">
            {episode.coinPrice === null && <p className="text-warning">Cần đặt giá Xu trước khi phát hành.</p>}
            {awaitingFinal && <p className="text-warning">Cần xác nhận Phim bản cuối trước khi phát hành.</p>}
            {unfinished.length > 0 && (
              <p className="text-warning">
                Dự án chưa xong: chỉ phát hành hoặc lên lịch khi mọi tập đã xác nhận Phim bản cuối. Còn {unfinished.length} tập:{' '}
                {unfinished.slice(0, 6).join(', ')}
                {unfinished.length > 6 ? '…' : ''}.
              </p>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <Button disabled={busy || releaseBlocked} onClick={() => setConfirming('now')}>
                Phát hành ngay
              </Button>
              <span className="text-muted-foreground px-1">hoặc</span>
              <FormField label="Lên lịch lúc" className="w-56">
                <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className={fieldInputClass} />
              </FormField>
              <Button
                variant="secondary"
                disabled={busy || releaseBlocked || !scheduleAt || new Date(scheduleAt) <= new Date()}
                onClick={() => setConfirming('schedule')}
              >
                {episode.status === 'SCHEDULED' ? 'Đổi lịch' : 'Lên lịch'}
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="font-semibold text-secondary-foreground">Lịch sử phát hành</p>
          {publications.data?.length === 0 && <Empty>Chưa phát hành lần nào.</Empty>}
          <ul className="space-y-2">
            {publications.data?.map((p) => (
              <li key={p.id} className="rounded-lg bg-muted/60 p-2.5 space-y-0.5">
                <p className="text-foreground">
                  {p.publishedAt
                    ? `Phát hành ${formatDateTime(p.publishedAt)}`
                    : p.scheduledAt
                      ? `Lên lịch ${formatDateTime(p.scheduledAt)}`
                      : 'Chờ phát hành'}{' '}
                  · {p.publishedBy.fullName}
                </p>
                {p.unpublishedAt && (
                  <p className="text-destructive">
                    {p.publishedAt ? (p.unpublishMode ? UNPUBLISH_MODE[p.unpublishMode].label : 'Gỡ') : 'Huỷ lịch'} {formatDateTime(p.unpublishedAt)}
                    {p.unpublishReason && ` · ${UNPUBLISH_REASON[p.unpublishReason]}`}
                    {p.unpublishNote && ` - ${p.unpublishNote}`}
                  </p>
                )}
                {canPublish && p === active && isIn(episode.status, ['PUBLISHED', 'SCHEDULED']) && (
                  <Button size="sm" variant="danger" className="mt-1.5" onClick={() => setTakingDown(p)}>
                    {p.publishedAt ? 'Gỡ tập' : 'Huỷ lịch'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ConfirmModal
        open={confirming !== null}
        title={confirming === 'schedule' ? 'Lên lịch phát hành tập' : 'Phát hành tập ngay'}
        description={`${heading} sẽ hiện với khán giả trên ứng dụng.`}
        details={[
          ['Giá Xu', formatNumber(episode.coinPrice)],
          ['Miễn phí cho thành viên', episode.isFreeForMember ? 'Có' : 'Không'],
          ...(confirming === 'schedule' && scheduleAt ? [['Thời điểm', formatDateTime(localDateTimeToIso(scheduleAt))] as [string, string]] : []),
        ]}
        consequence="Khán giả mua hoặc xem tập theo giá trên. Muốn dừng phải gỡ tập (người đã mua được hoàn Xu nếu gỡ hẳn)."
        confirmLabel={confirming === 'schedule' ? 'Lên lịch' : 'Phát hành'}
        busy={busy}
        onClose={() => setConfirming(null)}
        onConfirm={() => void publish(confirming === 'schedule')}
      />

      {takingDown && (
        <UnpublishModal
          publication={takingDown}
          onClose={() => setTakingDown(null)}
          onDone={async () => {
            setTakingDown(null);
            await refresh();
          }}
        />
      )}
    </Panel>
  );
}
