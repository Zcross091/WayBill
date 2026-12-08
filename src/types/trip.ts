export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD';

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
  amountCents: number;
  paidById: string;
  participantIds: string[];
  splitMode: SplitMode;
  /** Used when splitMode === 'exact'; maps participantId -> integer cents */
  exactSharesCents?: Record<string, number>;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface RecordedSettlement {
  id: string;
  fromId: string;
  toId: string;
  amountCents: number;
  date: string;
}

export interface Trip {
  id: string;
  name: string;
  currency: CurrencyCode;
  travelers: Traveler[];
  expenses: Expense[];
  settlements: RecordedSettlement[];
  createdAt: string;
}

export interface PersonBalance {
  travelerId: string;
  name: string;
  color: string;
  /** Total paid on receipts */
  receiptsPaidCents: number;
  /** Total fair share across all participated receipts */
  totalShareCents: number;
  /** Total settlement transfers sent */
  settlementsSentCents: number;
  /** Total settlement transfers received */
  settlementsReceivedCents: number;
  /**
   * Net balance after receipts AND recorded settlements:
   * Positive = gets back money; Negative = owes money; 0 = settled.
   */
  netBalanceCents: number;
  /** Count of receipts this traveler participated in */
  expenseCount: number;
}

export interface SettlementTransfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amountCents: number;
}

export interface CategorySummary {
  category: ExpenseCategory;
  label: string;
  totalCents: number;
  count: number;
  percentage: number;
}

export interface TripCalculation {
  totalSpendCents: number;
  expenseCount: number;
  averagePerPersonCents: number;
  balances: PersonBalance[];
  transfers: SettlementTransfer[];
  categories: CategorySummary[];
  totalUnsettledCents: number;
}
