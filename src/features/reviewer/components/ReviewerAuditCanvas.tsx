'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StatusPill } from '@/components/data/ui';
import { HlsPreview } from '@/features/production/components/episode/HlsPreview';
import { AI_PARTS, EPISODE_STATUS, INGEST_STATUS, LABEL_TYPE } from '@/features/production/lib/labels';
import { episodeOrdinal, seasonName } from '@/lib/seasonLabel';
import type { Episode, MediaAsset, ProjectDetail } from '@/types/production';

const TAB = 'px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all';
const tabClass = (active: boolean) => `${TAB} ${active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`;
const NAV = 'w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:bg-muted';

/** Centre of the audit desk: the delivered version, its versions, the script and AI disclosure, then `children` (the review steps). */
export function ReviewerAuditCanvas({
  project,
  episode,
  versions,
  selected,
  onPick,
  previousHref,
  nextHref,
  children,
}: {
  project: ProjectDetail;
  episode: Episode;
  versions: MediaAsset[];
  selected: MediaAsset | null;
  onPick: (id: string) => void;
  previousHref: string | null;
  nextHref: string | null;
  children?: ReactNode;
}) {
  const season = project.seasons.find((s) => s.id === episode.seasonId);
  const place = season
    ? `${project.projectType === 'MULTI_SEASON' ? `${seasonName(season.seasonNumber, project.projectType)} · ` : ''}Tập ${episodeOrdinal(season, episode.id)}`
    : `Tập ${episode.episodeNumber}`;
  const [tab, setTab] = useState<'script' | 'ai'>('script');
  const episodeScript = episode.script?.trim();

  return (
    <div className="flex-1 min-w-0 h-full bg-background p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="min-w-0">
          <Link href={`/manager/projects/${project.id}`} className="text-xs text-muted-foreground hover:text-foreground">
            {project.title}
          </Link>
          <h1 className="text-xl font-extrabold text-foreground tracking-tight flex flex-wrap items-center gap-2">
            {place}: {episode.title} <StatusPill {...EPISODE_STATUS[episode.status]} />
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          {previousHref && (
            <Link href={previousHref} aria-label="Tập trước trong danh sách chờ duyệt" className={NAV}>
              <ChevronLeft className="w-4 h-4" />
            </Link>
          )}
          {nextHref && (
            <Link href={nextHref} aria-label="Tập sau trong danh sách chờ duyệt" className={NAV}>
              <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </header>

      {selected?.streamUrl && selected.ingestStatus === 'READY' ? (
        <section aria-label="Xem bản phim">
          <HlsPreview src={selected.streamUrl} />
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed border-input p-10 text-center text-sm text-muted-foreground">
          {selected ? `Bản ${selected.version}: ${INGEST_STATUS[selected.ingestStatus].label}` : 'Hãng phim chưa nộp bản phim nào cho tập này.'}
        </p>
      )}

      {versions.length > 0 && (
        <div role="group" aria-label="Các bản Hãng phim đã nộp" className="flex flex-wrap items-center gap-2 text-xs">
          {versions.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === selected?.id} onClick={() => onPick(v.id)} className={tabClass(v.id === selected?.id)}>
              Bản {v.version}
            </button>
          ))}
        </div>
      )}

      <section className="rounded-2xl bg-card border border-border p-5 space-y-4">
        <div role="tablist" aria-label="Đối chiếu" className="flex items-center gap-2">
          <button type="button" role="tab" aria-selected={tab === 'script'} onClick={() => setTab('script')} className={tabClass(tab === 'script')}>
            Kịch bản tập
          </button>
          <button type="button" role="tab" aria-selected={tab === 'ai'} onClick={() => setTab('ai')} className={tabClass(tab === 'ai')}>
            Khai báo AI
          </button>
        </div>

        {tab === 'script' &&
          (episodeScript ? (
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-muted/60 p-3 font-mono text-[11px] leading-relaxed text-secondary-foreground">{episodeScript}</pre>
          ) : (
            <p className="text-xs text-muted-foreground">Tập này chưa có kịch bản dạng văn bản.</p>
          ))}

        {tab === 'ai' &&
          (selected ? (
            <dl className="text-xs space-y-2 text-secondary-foreground">
              <div>
                <dt className="font-semibold">Phần do AI tạo</dt>
                <dd>{selected.aiDisclosure.aiGeneratedParts.map((p) => AI_PARTS.find((x) => x.value === p)?.label ?? p).join(', ')}</dd>
              </div>
              <div>
                <dt className="font-semibold">Nhãn Hãng phim đề xuất</dt>
                <dd>{LABEL_TYPE[selected.proposedLabelType]}</dd>
              </div>
              <div>
                <dt className="font-semibold">Cam kết của Hãng phim</dt>
                <dd>
                  {selected.aiDisclosure.noRealPersonLikeness ? 'Không mô phỏng người thật' : 'Chưa cam kết về người thật'} ·{' '}
                  {selected.aiDisclosure.noCopyrightedMaterial ? 'Không dùng tác phẩm có bản quyền' : 'Chưa cam kết về bản quyền'}
                </dd>
              </div>
              {selected.submissionNote && (
                <div>
                  <dt className="font-semibold">Ghi chú khi nộp</dt>
                  <dd className="whitespace-pre-line">{selected.submissionNote}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-xs text-muted-foreground">Chưa có bản phim để xem khai báo AI.</p>
          ))}
      </section>

      {children}
    </div>
  );
}
