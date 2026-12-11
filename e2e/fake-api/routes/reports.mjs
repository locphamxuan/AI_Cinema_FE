// Báo cáo & tài chính (reports/finance): the Admin dashboard and the finance screens read these.
import { on, refuse } from '../core.mjs';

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
    costEstimated: false,
    grossSalesVnd: 152000000,
    refundedVnd: 2000000,
    revenueVnd: 150000000,
    commissionVnd: 30000000,
    profitVnd: 20000000,
  },
  {
    movieId: '11111111-1111-4111-8111-000000000002',
    title: 'Mùa Đông ấm',
    studioName: null,
    createdAt: '2026-10-01T03:00:00.000Z',
    productionCostVnd: 80000000,
    costEstimated: true,
    grossSalesVnd: 50000000,
    refundedVnd: 0,
    revenueVnd: 50000000,
    commissionVnd: 0,
    profitVnd: -30000000,
  },
];

on('GET', '/admin/finance/films', () => ({
  totals: {
    productionCostVnd: 180000000,
    revenueVnd: 200000000,
    commissionVnd: 30000000,
    profitVnd: -10000000,
    costedMovies: 2,
    planRevenueVnd: 60000000,
    platformProfitVnd: 50000000,
  },
  planMonths: [
    { period: '2026-11', revenueVnd: 35000000, payments: 350 },
    { period: '2026-10', revenueVnd: 25000000, payments: 250 },
  ],
  films: FILMS,
}));

const EPISODE = {
  episodeId: '22222222-2222-4222-8222-000000000001',
  episodeNumber: 1,
  episodeTitle: 'Khởi đầu',
  contractId: '33333333-3333-4333-8333-000000000001',
  commissionPercent: 20,
  unlockCount: 1520,
  grossVnd: 152000000,
  refundVnd: 2000000,
  netVnd: 150000000,
  commissionVnd: 30000000,
};

/** What the studios are owed per film (11/12/2026): the payments recorded here take it down. */
on('GET', '/admin/finance/commissions', ({ db }) => {
  const payments = db.commissionPayments ?? [];
  const paidVnd = payments.reduce((sum, p) => sum + p.amountVnd, 0);
  return [
    {
      movieId: FILMS[0].movieId,
      movieTitle: FILMS[0].title,
      studioId: 'studio-lumen',
      studioName: 'Lumen Studio',
      commissionPercents: [20],
      unlockCount: EPISODE.unlockCount,
      grossVnd: EPISODE.grossVnd,
      refundVnd: EPISODE.refundVnd,
      netVnd: EPISODE.netVnd,
      commissionVnd: EPISODE.commissionVnd,
      paidVnd,
      balanceVnd: EPISODE.commissionVnd - paidVnd,
      outstandingVnd: Math.max(0, EPISODE.commissionVnd - paidVnd),
      episodes: [EPISODE],
      payments,
    },
  ];
});

on('POST', '/admin/finance/commissions/:movieId/payments', ({ db, body }) => {
  db.commissionPayments ??= [];
  const owed = EPISODE.commissionVnd - db.commissionPayments.reduce((sum, p) => sum + p.amountVnd, 0);
  if (!(body.amountVnd > 0) || body.amountVnd > owed) throw refuse(400, `The payment is more than the ${owed} VND still owed`);
  const payment = { id: `pay-${db.commissionPayments.length + 1}`, amountVnd: body.amountVnd, paidOn: body.paidOn, reference: body.reference, method: 'Chuyển khoản ngân hàng', note: body.note ?? null };
  db.commissionPayments.push(payment);
  return payment;
});
