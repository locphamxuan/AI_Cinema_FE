/** MF-5 Financial Dashboard (BE src/modules/platform/finance). Every amount is whole VND. */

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
  revenueVnd: number;
  /** What the studios earned from the film on statements the Admin finalized (revenue sharing, 11/12/2026). */
  studioShareVnd: number;
  profitVnd: number;
}

export interface FilmFinanceReport {
  /** "YYYY-MM", the running month in Vietnam: its plan revenue is shared at the start of next month. */
  currentPeriod: string;
  /** Latest month whose plan revenue was shared; null before the first one. */
  lastSharedPeriod: string | null;
  totals: {
    productionCostVnd: number;
    episodeSalesVnd: number;
    revenueVnd: number;
    studioShareVnd: number;
    profitVnd: number;
    costedMovies: number;
  };
  films: FilmFinance[];
}
