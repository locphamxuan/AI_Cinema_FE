'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import type { FilmFinance } from '@/types/finance';
import { day, signTone, vnd } from './financeFormat';

export type SortKey = 'title' | 'productionCostVnd' | 'revenueVnd' | 'commissionVnd' | 'profitVnd';
export interface Sort {
  key: SortKey;
  desc: boolean;
}

/** Each money column with what it means, shown on hover. */
const COLUMNS: { key: Exclude<SortKey, 'title'>; label: string; hint: string }[] = [
  {
    key: 'productionCostVnd',
    label: 'Chi phí sản xuất',
    hint: 'Giá trị hợp đồng đã ký (cùng khoản đã chi cho Hãng phim bị thay); khi chưa ký là ngân sách dự kiến.',
  },
  { key: 'revenueVnd', label: 'Doanh thu mở khóa tập', hint: 'Xu chính thành viên trả để mở khóa các tập của phim, đã trừ Xu hoàn khi tập bị gỡ.' },
  { key: 'commissionVnd', label: 'Hoa hồng Hãng phim', hint: 'Hoa hồng Hãng phim được hưởng trên doanh thu mở khóa tập, đã trả hoặc chưa.' },
  { key: 'profitVnd', label: 'Lợi nhuận', hint: 'Doanh thu mở khóa tập − Chi phí sản xuất − Hoa hồng Hãng phim.' },
];

export function compare(a: FilmFinance, b: FilmFinance, key: SortKey): number {
  if (key === 'title') return a.title.localeCompare(b.title, 'vi') || a.createdAt.localeCompare(b.createdAt);
  return (a[key] ?? Number.NEGATIVE_INFINITY) - (b[key] ?? Number.NEGATIVE_INFINITY);
}

/** One row per film; the studio and creation date under the title tell apart films with the same name. */
export function FilmProfitTable({ rows, sort, onSort }: { rows: FilmFinance[]; sort: Sort; onSort: (key: SortKey) => void }) {
  return (
    <Table className="text-xs">
      <TableHeader>
        <TableRow>
          <SortHead label="Phim" sortKey="title" sort={sort} onSort={onSort} />
          {COLUMNS.map((c) => (
            <SortHead key={c.key} label={c.label} hint={c.hint} sortKey={c.key} sort={sort} onSort={onSort} right />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((f) => (
            <TableRow key={f.movieId}>
              <TableCell className="max-w-64 whitespace-normal">
                <p className="font-medium">{f.title}</p>
                <p className="text-muted-foreground">
                  {[f.studioName, `tạo ngày ${day(f.createdAt)}`].filter(Boolean).join(' · ')}
                </p>
              </TableCell>
               <TableCell className="text-right tabular-nums">
                 {vnd(f.productionCostVnd)}
                 {f.costEstimated && f.productionCostVnd > 0 && <p className="text-muted-foreground">ngân sách dự kiến</p>}
               </TableCell>
               <TableCell className="text-right tabular-nums">
                 {vnd(f.revenueVnd)}
                 {f.refundedVnd > 0 && <p className="text-muted-foreground">đã trừ hoàn {vnd(f.refundedVnd)}</p>}
               </TableCell>
              <Money value={f.commissionVnd} />
              <Money value={f.profitVnd} className={signTone(f.profitVnd)} strong />
            </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Money({ value, strong = false, className = '' }: { value: number; strong?: boolean; className?: string }) {
  return <TableCell className={`text-right tabular-nums ${strong ? 'font-medium' : ''} ${className}`}>{vnd(value)}</TableCell>;
}

function SortHead({ label, hint, sortKey, sort, onSort, right = false }: { label: string; hint?: string; sortKey: SortKey; sort: Sort; onSort: (key: SortKey) => void; right?: boolean }) {
  const active = sort.key === sortKey;
  const Icon = sort.desc ? ArrowDown : ArrowUp;
  return (
    <TableHead className={`whitespace-nowrap ${right ? 'text-right' : ''}`} aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
      <button
        type="button"
        title={hint}
        onClick={() => onSort(sortKey)}
        className={`inline-flex cursor-pointer items-center gap-1 hover:text-foreground ${active ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        {label}
        {active && <Icon className="size-3" aria-hidden="true" />}
      </button>
    </TableHead>
  );
}
