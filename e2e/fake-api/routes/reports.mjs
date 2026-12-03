// Báo cáo & tài chính (reports/finance): the Admin dashboard and the finance screens read these.
import { on } from '../core.mjs';

const range = (query) => ({ from: query.get('from') ?? null, to: query.get('to') ?? null });

on('GET', '/admin/reports/revenue', ({ query }) => ({
  ...range(query),
  totals: { paidCycles: 0, coins: 0, mainCoins: 0, bonusCoins: 0 },
  byPlan: [],
}));
const FILMS = [
  {
    movieId: '11111111-1111-4111-8111-000000000001',
    title: 'Ánh sáng cuối',
    studioName: 'Lumen Studio',
    createdAt: '2026-10-01T03:00:00.000Z',
    productionCostVnd: 100000000,
    episodeSalesVnd: 150000000,
    refundedVnd: 0,
    planShareVnd: 20000000,
    revenueVnd: 170000000,
    profitVnd: 70000000,
      },
  {
    movieId: '11111111-1111-4111-8111-000000000002',
    title: 'Mùa Đông ấm',
    studioName: null,
    createdAt: '2026-10-01T03:00:00.000Z',
    productionCostVnd: 0,
    episodeSalesVnd: 50000000,
    refundedVnd: 0,
    planShareVnd: 0,
    revenueVnd: 50000000,
    profitVnd: 50000000,
      },
];

on('GET', '/admin/finance/films', () => ({
  currentPeriod: '2026-10',
  lastSharedPeriod: null,
  totals: {
    productionCostVnd: 100000000,
    episodeSalesVnd: 200000000,
    planShareVnd: 20000000,
    revenueVnd: 220000000,
    profitVnd: 120000000,
    marginPercent: 54.5,
    costedMovies: 1,
      },
  films: FILMS,
}));
