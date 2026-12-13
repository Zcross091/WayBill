export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'CAD'
  | 'CHF'
  | 'AUD'
  | 'MXN'
  | 'INR';

export type ExpenseCategory = 'lodging' | 'meals' | 'transit' | 'other';

export type SplitMode = 'equal' | 'exact';

export interface Traveler {
  id: string;
  name: string;
  color: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  /** Receipt currency (may differ from trip.currency on cross-border trips) */
  currency: CurrencyCode;
  /** Amount in the smallest unit of `currency` (e.g. cents for USD/EUR, whole yen for JPY) */
  amountMinor: number;
  /** Optional receipt-specific FX override: 1 unit of expense.currency = fxRateOverride units of trip.currency */
  fxRateOverride?: number;
  paidById: string;
  participantIds: string[];
  splitMode: SplitMode;
  /** Used when splitMode === 'exact'; maps participantId -> integer minor units in `expense.currency` */
  exactSharesMinor?: Record<string, number>;
  date: string; // YYYY-MM-DD
  note?: string;
  /** Optional mobile photo URL (generated asset path or compressed data URL) */
  photoUrl?: string;
}

export interface RecordedSettlement {
  id: string;
  fromId: string;
  toId: string;
  currency: CurrencyCode;
  /** Amount paid in smallest unit of `currency` */
  amountMinor: number;
  date: string;
}

export interface Trip {
  id: string;
  name: string;
  /** Optional mobile-ready 16:9 cover photo for trip header */
  coverPhotoUrl?: string;
  /** Base / settlement currency in which balances and transfers are computed */
  currency: CurrencyCode;
  /** Exchange rates expressed as currency units per 1 USD (USD is always 1) */
  exchangeRates: Record<CurrencyCode, number>;
  travelers: Traveler[];
  expenses: Expense[];
  settlements: RecordedSettlement[];
  /** Optional banner notice set when an expense is edited or deleted while settlements exist */
  lastPostSettlementChange?: {
    action: 'edited' | 'deleted';
    expenseTitle: string;
    timestamp: string;
  } | null;
  createdAt: string;
}

export interface PersonBalance {
  travelerId: string;
  name: string;
  color: string;
  /** Total paid on receipts (converted to trip base currency minor units) */
  receiptsPaidMinor: number;
  /** Total fair share across participated receipts (trip base currency minor units) */
  totalShareMinor: number;
  /** Total settlement transfers sent (trip base currency minor units) */
  settlementsSentMinor: number;
  /** Total settlement transfers received (trip base currency minor units) */
  settlementsReceivedMinor: number;
  /**
   * Net balance after receipts AND recorded settlements (trip base currency minor units):
   * Positive = gets back money; Negative = owes money; 0 = settled.
   */
  netBalanceMinor: number;
  /** Count of receipts this traveler participated in */
  expenseCount: number;
}

export interface SettlementTransfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amountMinor: number;
  /** True when a prior recorded settlement caused the sender to now owe a refund back */
  isAdjustment?: boolean;
}

export interface CategorySummary {
  category: ExpenseCategory;
  label: string;
  totalMinor: number;
  count: number;
  percentage: number;
}

export interface TripCalculation {
  baseCurrency: CurrencyCode;
  totalSpendMinor: number;
  expenseCount: number;
  averagePerPersonMinor: number;
  balances: PersonBalance[];
  transfers: SettlementTransfer[];
  categories: CategorySummary[];
  totalUnsettledMinor: number;
  /** Distinct currencies appearing across receipts in this trip */
  usedCurrencies: CurrencyCode[];
}
