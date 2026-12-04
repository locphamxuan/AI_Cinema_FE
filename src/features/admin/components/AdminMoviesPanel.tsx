'use client';

import { Fragment, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, Film } from 'lucide-react';
import { CARD, Empty, ErrorNote, Loading } from '@/components/data/ui';
import { useResource } from '@/hooks/useResource';
import { formatNumber } from '@/lib/format';
import { productionPaths } from '@/features/production/lib/routes';
import { filmReportService } from '@/services/filmReportService';
import type { FilmFigures } from '@/types/film-report';
import { Pager, pageOf } from '@/components/data/Pager';
import { Select } from '@/components/ui/Select';
import { productionService } from '@/services/productionService';
import { AdminEpisodePricing } from './AdminEpisodePricing';
import { fieldInputClass } from '@/components/ui/FormField';
import { AdminGenresPanel } from './AdminGenresPanel';

const STAT = 'inline-flex items-center gap-1 tabular-nums';

/**
 * Film management: every movie on the platform with its likes, plays, purchases and the Xu Members paid, then the
 * same figures episode by episode. A genre filter and a title search narrow the list; the totals follow the filter.
 */
export function AdminMoviesPanel() {
  const genres = useResource('admin:films:genres', filmReportService.genres);
  const films = useResource('admin:films:all', () => filmReportService.movies());
  const settings = useResource('settings', productionService.getPlatformSettings);
  const range =
    settings.data?.episodeCoinPriceMin !== undefined && settings.data?.episodeCoinPriceMax !== undefined
      ? { min: settings.data.episodeCoinPriceMin, max: settings.data.episodeCoinPriceMax }
      : undefined;
  const reloadFilms = async () => {
    await films.reload();
  };
  const [genreId, setGenreId] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const needle = query.trim().toLocaleLowerCase('vi');
  const rows = (films.data ?? []).filter(
    (film) =>
      (!genreId || film.genres.some((genre) => genre.id === genreId)) &&
      (!needle || film.title.toLocaleLowerCase('vi').includes(needle)),
  );
  const paged = pageOf(rows, page, 10);
  const total = (key: 'likeCount' | 'viewCount' | 'purchases' | 'coinsEarned') => rows.reduce((n, f) => n + f[key], 0);
  const genreOptions = [
    { value: '', label: `Tất cả thể loại (${films.data?.length ?? 0})` },
    ...(genres.data ?? []).map((g) => ({ value: g.id, label: `${g.name} (${g.movieCount})` })),
  ];
  const movieCount = new Map((genres.data ?? []).map((g) => [g.id, g.movieCount]));
  const afterGenreDeleted = async () => {
    setGenreId('');
    setPage(1);
    await Promise.all([genres.reload(), films.reload()]);
  };
  const refilter = (change: () => void) => {
    change();
    setOpen(null);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">Quản lý phim</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Mọi phim đang có trên nền tảng: lượt thích, lượt xem, lượt mua và Xu thành viên đã trả, chi tiết tới từng tập.
        </p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Tổng theo bộ lọc">
        <Figure label="Lượt thích" value={total('likeCount')} />
        <Figure label="Lượt xem" value={total('viewCount')} />
        <Figure label="Lượt mua" value={total('purchases')} />
        <Figure label="Xu nhận được" value={total('coinsEarned')} />
      </div>
      <section className={CARD} aria-label="Danh sách phim">
        {/* Search on the left, genre on the right, on one line (owner, 04/12/2026). */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
          <input
            type="search"
            value={query}
            onChange={(e) => refilter(() => setQuery(e.target.value))}
            placeholder="Tìm tên phim"
            aria-label="Tìm tên phim"
            className={`${fieldInputClass} py-1.5 w-full sm:w-72`}
          />
          <Select
            value={genreId}
            onChange={(value) => refilter(() => setGenreId(value))}
            options={genreOptions}
            size="sm"
            className="w-56"
            aria-label="Lọc theo thể loại"
          />
        </div>
        <div className="px-6 py-5">
          {(films.error || genres.error) && <ErrorNote message={films.error ?? genres.error ?? ''} onRetry={films.error ? films.reload : genres.reload} />}
          {films.loading && !films.data && <Loading />}
          {films.data && rows.length === 0 && <Empty>{films.data.length ? 'Không có phim khớp bộ lọc.' : 'Chưa có phim nào trên nền tảng.'}</Empty>}
          {rows.length > 0 && (
            <div className="overflow-x-auto -mx-6 -my-6">
              <table className="w-full text-xs">
                <thead className="text-[11px] text-muted-foreground text-left bg-muted/60 border-b border-border">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Phim</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Lượt thích</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Lượt xem</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Lượt mua</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Xu nhận được</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paged.rows.map((film) => (
                    <FilmRow
                      key={film.id}
                      film={film}
                      expanded={open === film.id}
                      onToggle={() => setOpen(open === film.id ? null : film.id)}
                      pricing={<AdminEpisodePricing episodes={film.episodes} range={range} onSaved={reloadFilms} />}
                    />
                  ))}
                </tbody>
              </table>
              <Pager page={page} totalPages={paged.totalPages} onChange={setPage} className="px-4 pb-4" />
            </div>
          )}
        </div>
      </section>
      <AdminGenresPanel movieCount={movieCount} onDeleted={afterGenreDeleted} />
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{formatNumber(value)}</p>
    </div>
  );
}

interface FilmRowProps {
  film: FilmFigures;
  expanded: boolean;
  onToggle: () => void;
  /** The Admin's price form for each episode, under the figures. */
  pricing: ReactNode;
}

function FilmRow({ film, expanded, onToggle, pricing }: FilmRowProps) {
  const many = film.episodes.length > 1;
  return (
    <Fragment>
      <tr className="hover:bg-muted">
        <td className="py-3 px-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Ẩn' : 'Xem'} từng tập của ${film.title}`}
              className="text-muted-foreground hover:text-primary cursor-pointer"
            >
              {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {film.posterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={film.posterUrl} alt="" className="w-9 h-12 rounded-md object-cover bg-muted" />
            ) : (
              <span className="w-9 h-12 rounded-md bg-muted flex items-center justify-center"><Film className="w-4 h-4 text-muted-foreground" /></span>
            )}
            <div className="min-w-0">
              <Link href={productionPaths.project('/admin', film.id, 'episodes')} className="font-semibold text-foreground hover:text-primary">
                {film.title}
              </Link>
              <p className="text-[11px] text-muted-foreground">
                {film.episodes.length} tập{film.releaseYear ? ` · ${film.releaseYear}` : ''}{film.ageRating ? ` · ${film.ageRating}` : ''} · {film.genres.map((g) => g.name).join(', ')}
              </p>
            </div>
          </div>
        </td>
        <td className="py-3 px-3 text-right"><span className={`${STAT} text-destructive`}>{formatNumber(film.likeCount)}</span></td>
        <td className="py-3 px-3 text-right"><span className={STAT}>{formatNumber(film.viewCount)}</span></td>
        <td className="py-3 px-3 text-right"><span className={STAT}>{formatNumber(film.purchases)}</span></td>
        <td className="py-3 px-4 text-right">
          <span className={`${STAT} text-warning font-bold`}>{formatNumber(film.coinsEarned)}</span>
          {film.refundedCoins > 0 && <span className="block text-xs text-destructive">đã hoàn {formatNumber(film.refundedCoins)}</span>}
        </td>
      </tr>
      {expanded && (
        <tr className="bg-muted/60">
          <td colSpan={5} className="px-4 py-3">
            {!many && <p className="text-[11px] text-muted-foreground mb-2">Phim một tập - số liệu của tập chính là của phim.</p>}
            <table className="w-full text-[11px]">
              <thead className="text-muted-foreground text-left">
                <tr>
                  <th className="py-1.5 pl-10">Tập</th>
                  <th className="py-1.5 text-right">Giá</th>
                  <th className="py-1.5 text-right">Lượt xem</th>
                  <th className="py-1.5 text-right">Lượt mua</th>
                  <th className="py-1.5 pr-0 text-right">Xu nhận được</th>
                </tr>
              </thead>
              <tbody>
                {film.episodes.map((e) => (
                  <tr key={e.id} className="border-t border-border">
                    <td className="py-1.5 pl-10">Tập {e.episodeNumber}{e.title && e.title !== `Tập ${e.episodeNumber}` ? ` - ${e.title}` : ''}</td>
                    <td className="py-1.5 text-right tabular-nums">{e.coinPrice ? `${e.coinPrice} Xu` : 'Miễn phí'}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatNumber(e.views)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatNumber(e.purchases)}</td>
                    <td className="py-1.5 text-right tabular-nums text-warning">
                      {formatNumber(e.coinsEarned)}
                      {e.refundedCoins > 0 && <span className="text-destructive"> (hoàn {formatNumber(e.refundedCoins)})</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pricing}
          </td>
        </tr>
      )}
    </Fragment>
  );
}