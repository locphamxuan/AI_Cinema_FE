/** MF-5 Financial Dashboard (BE src/modules/platform/finance). Every amount is whole VND. */

/** NO_COST: no production cost recorded yet, so break-even does not apply. */
export type BreakEvenStatus = 'NO_COST' | 'BROKE_EVEN' | 'NOT_YET';

export interface FilmFinance {
  movieId: string;
  title: string;
  /** Studio and creation date tell apart two films with the same title. */
  studioName: string | null;
  createdAt: string;
  productionCostVnd: number;
  /** Main Coin spent unlocking episodes, refunds already taken off; bonus Coin is not revenue. */
  episodeSalesVnd: number;
  refundedVnd: number;
  /** Share of the monthly-plan revenue, months already shared only. */
  planShareVnd: number;
  revenueVnd: number;
  profitVnd: number;
  breakEven: BreakEvenStatus;
}

export interface FilmFinanceReport {
  /** "YYYY-MM", the running month in Vietnam: its plan revenue is shared at the start of next month. */
  currentPeriod: string;
  /** Latest month whose plan revenue was shared; null before the first one. */
  lastSharedPeriod: string | null;
  totals: {
    productionCostVnd: number;
    episodeSalesVnd: number;
    planShareVnd: number;
    revenueVnd: number;
    profitVnd: number;
    /** Profit / revenue in percent; null without revenue. */
    marginPercent: number | null;
    costedMovies: number;
    brokeEvenMovies: number;
  };
  films: FilmFinance[];
}
