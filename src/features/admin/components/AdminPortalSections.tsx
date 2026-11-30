'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FileSignature, Film, ScrollText } from 'lucide-react';
import { StatCard } from '@/components/data/StatCard';
import { formatVnd } from '@/lib/format';
import type { AdminPipeline, ContractToSign, ReadyFilm } from '../adminPipeline';

const CARD = 'rounded-2xl bg-card ring-1 ring-foreground/10 p-6 shadow-xs';

/** Oversight (2026-11-28): what the Content Managers have on their desks; the Admin reads, it does not decide. */
export function PortalMetrics({ data }: { data: AdminPipeline }) {
  return (
    <section aria-label="Thống kê dự án và hợp đồng" className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Kịch bản chờ chốt bản cuối" value={data.finalScripts.length} icon={ScrollText} accent={1} note="Chốt xong là hợp đồng tự gửi Studio" />
        <StatCard label="Hợp đồng chờ Content Manager ký" value={data.contractsToSign.length} icon={FileSignature} accent={0} note="Studio đã ký trước" />
        <StatCard label="Phim bản cuối chờ phát hành" value={data.readyFilms.length} icon={Film} accent={2} note="Đã gắn nhãn AI và qua kiểm tra pháp lý" />
      </div>
      {data.finalScripts.length > 0 && (
        <ul aria-label="Kịch bản chờ chốt bản cuối" className="flex flex-wrap gap-2 pt-1 text-xs">
          {data.finalScripts.map((project) => (
            <li key={project.id}>
              <Link href={`/admin/projects/${project.id}?tab=script`} className="inline-flex items-center gap-1.5 rounded-full border border-viz-2/35 bg-viz-2/10 px-3 py-1.5 font-semibold text-amber-800 transition-colors hover:bg-viz-2/20 dark:text-amber-200">
                Xem kịch bản: {project.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Rounds the studio signed, waiting for the Content Manager in charge; the Admin follows them read-only. */
export function PortalContractsWaiting({ items }: { items: ContractToSign[] }) {
  const first = items[0];
  return (
    <section
      aria-label="Hợp đồng Studio chờ ký"
      className={`${CARD} relative flex flex-col justify-between gap-4 overflow-hidden pl-7 sm:flex-row sm:items-center ${first ? 'before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:bg-reel' : ''}`}
    >
      <div className="space-y-1.5">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-reel">
          Hợp đồng Studio chờ ký
          {items.length > 0 && <span className="rounded-full bg-reel/12 px-2 py-0.5 text-xs tabular-nums">{items.length} hợp đồng chờ</span>}
        </p>
        {first ? (
          <>
            <h3 className="font-display text-lg font-semibold text-foreground text-balance">
              {first.project.title} <span className="font-sans text-sm font-normal text-muted-foreground">với Studio {first.contract.studio.name}</span>
            </h3>
            <p className="text-sm text-muted-foreground">
              Studio đề xuất <strong className="font-semibold text-foreground tabular-nums">{formatVnd(first.contract.costVnd)}</strong> và đã ký; chờ Content Manager phụ trách ký hoặc đề xuất giá khác.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Không có hợp đồng nào chờ Content Manager ký.</p>
        )}
      </div>
      {first && (
        <Link
          href={`/admin/projects/${first.project.id}?tab=contract`}
          className="shrink-0 self-start sm:self-center inline-flex h-10 items-center rounded-lg border border-input px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted/60"
        >
          Xem hợp đồng
        </Link>
      )}
    </section>
  );
}

function ReadyFilmRow({ film: { project, episode } }: { film: ReadyFilm }) {
  return (
    <li className="flex flex-col justify-between gap-4 rounded-2xl bg-card p-4 shadow-xs ring-1 ring-foreground/10 transition-shadow hover:shadow-md sm:p-5 lg:flex-row lg:items-center">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-28 sm:w-36 aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-black/60 shrink-0 border border-border flex items-center justify-center">
          {project.posterUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.posterUrl} alt={project.title} className="w-full h-full object-cover" />
          ) : (
            <span className="text-[11px] text-muted-foreground">Chưa có ảnh</span>
          )}
        </div>
        <div className="space-y-1 min-w-0">
          <span className="text-xs font-medium text-reel">{project.genres.map((g) => g.name).join(' / ')}</span>
          <h4 className="truncate text-sm font-semibold text-foreground sm:text-base">
            {project.title} - Tập {episode.episodeNumber}: {episode.title}
          </h4>
          <p className="text-xs text-muted-foreground">Content Manager phụ trách: {project.manager.fullName}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 text-xs">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 font-semibold text-success">
          <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
          Đã gắn nhãn AI và đạt tuân thủ
        </span>
        <span className="text-muted-foreground">Studio: {project.studio?.name ?? '-'}</span>
      </div>
      <div className="shrink-0 flex flex-wrap gap-2">
        <Link href={`/admin/projects/${project.id}/episodes/${episode.id}`} className="px-4 py-2.5 rounded-full border border-input text-xs font-semibold text-secondary-foreground hover:bg-muted/60 transition-all">
          Xem phim bản cuối
        </Link>
      </div>
    </li>
  );
}

export function PortalReadyFilms({ films }: { films: ReadyFilm[] }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? films : films.slice(0, 5);
  return (
    <section aria-label="Phim bản cuối chờ phát hành" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">Phim bản cuối chờ phát hành</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Content Manager phụ trách đã duyệt, gắn nhãn AI, kiểm tra tuân thủ và xác nhận Phim bản cuối; họ đặt giá Coin rồi phát hành.
          </p>
        </div>
        <span className="w-fit shrink-0 rounded-full bg-viz-3/12 px-3 py-1 text-xs font-semibold tabular-nums text-teal-800 dark:text-teal-200">
          {films.length} tập chờ phát hành
        </span>
      </div>
      {films.length === 0 && <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">Chưa có Phim bản cuối nào chờ phát hành.</p>}
      <ul className="space-y-3">
        {shown.map((film) => (
          <ReadyFilmRow key={film.episode.id} film={film} />
        ))}
      </ul>
      {films.length > shown.length && (
        <button type="button" onClick={() => setShowAll(true)} className="text-xs font-semibold text-foreground hover:underline cursor-pointer">
          Xem thêm {films.length - shown.length} tập
        </button>
      )}
    </section>
  );
}
