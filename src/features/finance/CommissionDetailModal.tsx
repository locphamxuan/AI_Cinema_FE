'use client';

import { Fragment } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import { episodesBySeason, type EpisodeCommission, type FilmCommission } from '@/types/commission';
import { percentsLabel } from './CommissionTable';
import { vnd } from './financeFormat';

/** One episode, counted within its season. The revenue has the refunded Coins already taken off. */
function EpisodeRow({ episode: e }: { episode: EpisodeCommission }) {
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        Tập {e.seasonEpisodeNumber} · {e.episodeTitle}
      </TableCell>
      <TableCell className="text-right tabular-nums">{e.commissionPercent}%</TableCell>
      <TableCell className="text-right tabular-nums">{e.unlockCount.toLocaleString('vi-VN')}</TableCell>
      <TableCell className="text-right tabular-nums">{vnd(e.netVnd)}</TableCell>
      <TableCell className="text-right font-medium tabular-nums">{vnd(e.commissionVnd)}</TableCell>
    </TableRow>
  );
}

/** The basis of one film's commission, episode by episode, a multi-season film under its seasons. No member data. */
export function CommissionDetailModal({ ledger: l, onClose }: { ledger: FilmCommission; onClose: () => void }) {
  const seasons = episodesBySeason(l.episodes);
  return (
    <Modal open onClose={onClose} title={`Hoa hồng phim "${l.movieTitle}"`} subtitle={`${l.studioName} · ${percentsLabel(l)}`} maxWidth="max-w-3xl" tone="info">
      <div className="space-y-5 text-xs">
        <section className="space-y-2">
          <h3 className="font-semibold">Theo từng tập</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tập</TableHead>
                <TableHead className="text-right">Tỷ lệ</TableHead>
                <TableHead className="text-right">Lượt mở khóa</TableHead>
                <TableHead className="text-right">Doanh thu mở khóa tập</TableHead>
                <TableHead className="text-right">Hoa hồng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seasons
                ? seasons.map((season) => (
                    <Fragment key={season.seasonNumber}>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead colSpan={5} scope="rowgroup" className="h-8 font-semibold">
                          Mùa {season.seasonNumber}
                        </TableHead>
                      </TableRow>
                      {season.episodes.map((e) => (
                        <EpisodeRow key={e.episodeId} episode={e} />
                      ))}
                    </Fragment>
                  ))
                : l.episodes.map((e) => <EpisodeRow key={e.episodeId} episode={e} />)}
            </TableBody>
          </Table>
          <p className="text-right">
            Hoa hồng Hãng phim được hưởng: <span className="font-semibold">{vnd(l.commissionVnd)}</span>
          </p>
        </section>
      </div>
    </Modal>
  );
}
