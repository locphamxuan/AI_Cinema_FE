import type { PlanMonth } from '@/types/finance';

/** Which months of Monthly-plan revenue the chart shows: the latest twelve with payments, or a span of one year. */
export type PlanMonthFilter = { year: null } | { year: number; from: number; to: number };

export const LATEST = 12;
export const ALL_LATEST: PlanMonthFilter = { year: null };

/** The years that had a payment, newest first. */
export function planYears(months: PlanMonth[]): number[] {
  return [...new Set(months.map((m) => Number(m.period.slice(0, 4))))].sort((a, b) => b - a);
}

/**
 * The months to draw, oldest first. Within a year every month of the span is drawn, an empty one at zero, so a month
 * without payments reads as such instead of disappearing.
 */
export function filterPlanMonths(months: PlanMonth[], filter: PlanMonthFilter): PlanMonth[] {
  const sorted = [...months].sort((a, b) => a.period.localeCompare(b.period));
  if (filter.year === null) return sorted.slice(-LATEST);
  const byPeriod = new Map(sorted.map((m) => [m.period, m]));
  return Array.from({ length: filter.to - filter.from + 1 }, (_, i) => {
    const period = `${filter.year}-${String(filter.from + i).padStart(2, '0')}`;
    return byPeriod.get(period) ?? { period, revenueVnd: 0, payments: 0 };
  });
}

/** "12 tháng gần nhất", "Năm 2026" or "T3 – T6/2026": what the chart shows, on its filter button. */
export function filterLabel(filter: PlanMonthFilter): string {
  if (filter.year === null) return `${LATEST} tháng gần nhất`;
  if (filter.from === 1 && filter.to === 12) return `Năm ${filter.year}`;
  return filter.from === filter.to ? `T${filter.from}/${filter.year}` : `T${filter.from} – T${filter.to}/${filter.year}`;
}
