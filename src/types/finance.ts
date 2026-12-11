/** MF-5 Financial Dashboard (BE src/modules/platform/finance). Every amount is whole VND. */

export interface FilmFinance {
  movieId: string;
  title: string;
  /** Studio and creation date tell apart two films with the same title. */
  studioName: string | null;
  createdAt: string;
  /** The signed contracts' value (plus what was forfeited to replaced studios); the budget while none is signed. */
  productionCostVnd: number;
  /** True while no studio on the film has signed: the cost is the budget, an estimate. */
  costEstimated: boolean;
  /** Main Coin spent unlocking its episodes; bonus Coin is never revenue. */
  grossSalesVnd: number;
  /** Main Coin refunded when an episode was taken down. */
  refundedVnd: number;
  /** Episode unlocks less refunds: the film's whole revenue (the Monthly plan belongs to no film). */
  revenueVnd: number;
  /** Commission its studios earned on those unlocks, paid or not. */
  commissionVnd: number;
  profitVnd: number;
}

/** Main Coin paid for Monthly plans in one month in Vietnam ("YYYY-MM"). */
export interface PlanMonth {
  period: string;
  revenueVnd: number;
  payments: number;
}

export interface FilmFinanceReport {
  totals: {
    productionCostVnd: number;
    revenueVnd: number;
    commissionVnd: number;
    profitVnd: number;
    costedMovies: number;
    /** The platform's own revenue: every Monthly-plan payment not refunded. */
    planRevenueVnd: number;
    /** Monthly-plan revenue + the films' profit. */
    platformProfitVnd: number;
  };
  /** Newest month first. */
  planMonths: PlanMonth[];
  films: FilmFinance[];
}
