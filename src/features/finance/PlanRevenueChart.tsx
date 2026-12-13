'use client';

import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { BarChart } from '@/components/charts/BarChart';
import { Panel } from '@/components/data/ui';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { PlanMonth } from '@/types/finance';
import { ALL_LATEST, filterLabel, filterPlanMonths, planYears, type PlanMonthFilter } from './planMonthFilter';

const PLAN = 'var(--chart-5)';
const plain = (n: number) => `${n.toLocaleString('vi-VN')}`;
/** "T10/26": a month short enough for the axis. */
const shortMonth = (period: string) => `T${Number(period.slice(5))}/${period.slice(2, 4)}`;
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Tháng ${i + 1}` }));

/** The year and the span of months to show; "12 tháng gần nhất" until the Admin picks a year. */
function FilterModal({ years, value, onApply, onClose }: { years: number[]; value: PlanMonthFilter; onApply: (f: PlanMonthFilter) => void; onClose: () => void }) {
  const [year, setYear] = useState(value.year === null ? '' : String(value.year));
  const [from, setFrom] = useState(String(value.year === null ? 1 : value.from));
  const [to, setTo] = useState(String(value.year === null ? 12 : value.to));
  const yearOptions = [{ value: '', label: 'Mọi năm' }, ...years.map((y) => ({ value: String(y), label: `Năm ${y}` }))];
  const wrong = year !== '' && Number(from) > Number(to);

  return (
    <Modal open onClose={onClose} title="Lọc doanh thu gói Tháng" maxWidth="max-w-md" tone="info">
      <div className="space-y-4 text-sm">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Năm</span>
          <Select aria-label="Năm" value={year} onChange={setYear} options={yearOptions} className="w-full" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Từ tháng</span>
            <Select aria-label="Từ tháng" value={from} onChange={setFrom} options={MONTH_OPTIONS} className="w-full" disabled={year === ''} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Đến tháng</span>
            <Select aria-label="Đến tháng" value={to} onChange={setTo} options={MONTH_OPTIONS} className="w-full" disabled={year === ''} />
          </label>
        </div>
        {year === '' && <p className="text-xs text-muted-foreground">Chưa chọn năm: biểu đồ hiện 12 tháng gần nhất có thanh toán.</p>}
        {wrong && (
          <p role="alert" className="text-xs text-destructive">
            Tháng bắt đầu phải trước hoặc bằng tháng kết thúc.
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onApply(ALL_LATEST)}>
            Đặt lại
          </Button>
          <Button
            disabled={wrong}
            onClick={() => onApply(year === '' ? ALL_LATEST : { year: Number(year), from: Number(from), to: Number(to) })}
          >
            Áp dụng
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** The platform's Monthly-plan revenue month by month, refunds taken off; the Admin narrows it to a year and months. */
export function PlanRevenueChart({ months }: { months: PlanMonth[] }) {
  const [filter, setFilter] = useState<PlanMonthFilter>(ALL_LATEST);
  const [open, setOpen] = useState(false);
  const shown = filterPlanMonths(months, filter);
  const empty = shown.every((m) => m.revenueVnd === 0);

  return (
    <Panel
      title="Doanh thu gói Tháng theo tháng"
      actions={
        months.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`Lọc theo tháng và năm: ${filterLabel(filter)}`}>
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            {filterLabel(filter)}
          </Button>
        )
      }
    >
      {months.length === 0 || (filter.year === null && shown.length === 0) ? (
        <p className="py-10 text-center text-xs text-muted-foreground">Chưa có thanh toán gói Tháng nào.</p>
      ) : (
        <>
          {empty && <p className="pb-2 text-center text-xs text-muted-foreground">Không có thanh toán gói Tháng trong khoảng này.</p>}
          <BarChart
            categories={shown.map((m) => shortMonth(m.period))}
            valueUnit="VND"
            formatValue={plain}
            series={[{ name: 'Gói Tháng', color: PLAN, values: shown.map((m) => m.revenueVnd) }]}
          />
        </>
      )}
      {open && (
        <FilterModal
          years={planYears(months)}
          value={filter}
          onClose={() => setOpen(false)}
          onApply={(next) => {
            setFilter(next);
            setOpen(false);
          }}
        />
      )}
    </Panel>
  );
}
