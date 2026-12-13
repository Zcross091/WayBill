import { ArrowRight, Check, Plus, X } from 'lucide-react';
import type {
  Expense,
  SettlementTransfer,
  Trip,
  TripCalculation,
} from '../types/trip';
import {
  CATEGORY_LABELS,
  convertMinorUnits,
  formatMoney,
  formatShortDate,
  getInitials,
} from '../utils/format';
import { ResilientPhoto } from './ResilientPhoto';
import type { WorkspaceView } from './Sidebar';

interface OverviewViewProps {
  trip: Trip;
  calc: TripCalculation;
  onNavigate: (view: WorkspaceView) => void;
  onOpenAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onViewPhoto: (expense: Expense) => void;
  onRecordSettlement: (transfer: SettlementTransfer) => void;
  onDismissPostSettlementNotice: () => void;
}

const CATEGORY_BAR_COLORS: Record<string, string> = {
  lodging: 'bg-blue-700',
  meals: 'bg-teal-600',
  transit: 'bg-amber-600',
  other: 'bg-slate-500',
};

export function OverviewView({
  trip,
  calc,
  onNavigate,
  onOpenAddExpense,
  onEditExpense,
  onViewPhoto,
  onRecordSettlement,
  onDismissPostSettlementNotice,
}: OverviewViewProps) {
  const travelerNameById = new Map(trip.travelers.map((t) => [t.id, t.name]));
  const recentExpenses = [...trip.expenses]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const photoCount = trip.expenses.filter((e) => Boolean(e.photoUrl)).length;

  const hasExpenses = trip.expenses.length > 0;
  const multiCurrencyNote =
    calc.usedCurrencies.length > 1
      ? ` · ${calc.usedCurrencies.join(' + ')} → ${trip.currency}`
      : '';

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Trip Header / Cover Banner */}
      {trip.coverPhotoUrl ? (
        <section
          aria-label="Trip cover header"
          className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[196px] sm:h-48 lg:h-52"
        >
          <ResilientPhoto
            src={trip.coverPhotoUrl}
            alt={`Cover photograph for ${trip.name}`}
            fallbackLabel={trip.name}
            loading="eager"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/15"
            aria-hidden="true"
          />
          <div className="relative z-10 h-full min-h-[196px] sm:min-h-0 p-4 sm:p-6 flex flex-col justify-end sm:flex-row sm:items-end sm:justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                {trip.name}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-200 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>{trip.travelers.length} travelers</span>
                <span aria-hidden="true">·</span>
                <span>
                  {calc.expenseCount}{' '}
                  {calc.expenseCount === 1 ? 'receipt' : 'receipts'}
                </span>
                {photoCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  {calc.transfers.length === 0
                    ? 'All balances settled'
                    : `${calc.transfers.length} ${
                        calc.transfers.length === 1 ? 'transfer' : 'transfers'
                      } to settle`}
                </span>
                {multiCurrencyNote && <span>{multiCurrencyNote}</span>}
              </p>
            </div>
            {photoCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('receipts')}
                className="self-start sm:self-auto text-xs font-medium text-white/95 hover:text-white underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded"
              >
                Browse {photoCount} receipt {photoCount === 1 ? 'photo' : 'photos'}
              </button>
            )}
          </div>
        </section>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {trip.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {trip.travelers.length} travelers
              <span aria-hidden="true"> · </span>
              {calc.expenseCount}{' '}
              {calc.expenseCount === 1 ? 'receipt' : 'receipts'}
              <span aria-hidden="true"> · </span>
              {calc.transfers.length === 0
                ? 'All balances settled'
                : `${calc.transfers.length} ${
                    calc.transfers.length === 1 ? 'transfer' : 'transfers'
                  } to settle`}
              {multiCurrencyNote}
            </p>
          </div>
        </div>
      )}

      {/* Post-Settlement Change Notice Banner */}
      {trip.lastPostSettlementChange && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-start justify-between gap-4"
        >
          <div className="text-sm text-amber-950">
            <span className="font-medium">
              Balances adjusted after recorded payments:
            </span>{' '}
            &ldquo;{trip.lastPostSettlementChange.expenseTitle}&rdquo; was{' '}
            {trip.lastPostSettlementChange.action}. Existing paid transfers were
            preserved and minimum transfers updated automatically.{' '}
            <button
              type="button"
              onClick={() => onNavigate('settlement')}
              className="font-medium underline underline-offset-2 hover:text-amber-800 whitespace-nowrap"
            >
              Review settlement plan
            </button>
          </div>
          <button
            type="button"
            onClick={onDismissPostSettlementNotice}
            aria-label="Dismiss adjustment notice"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-amber-700 hover:bg-amber-100 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Primary KPI Strip */}
      <section
        aria-label="Trip summary totals"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 xl:grid-cols-4 overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-r border-slate-200 xl:border-b-0">
          <div className="text-xs font-medium text-slate-500">
            Total trip spend
          </div>
          <div
            data-testid="metric-total-spend"
            className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums"
          >
            {formatMoney(calc.totalSpendMinor, trip.currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {calc.expenseCount} shared{' '}
            {calc.expenseCount === 1 ? 'receipt' : 'receipts'}
          </div>
        </div>

        <div className="p-4 sm:p-5 border-b border-slate-200 xl:border-b-0 xl:border-r">
          <div className="text-xs font-medium text-slate-500">
            Average per traveler
          </div>
          <div className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(calc.averagePerPersonMinor, trip.currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {trip.travelers.length}{' '}
            {trip.travelers.length === 1 ? 'person' : 'people'} in group
          </div>
        </div>

        <div className="p-4 sm:p-5 border-r border-slate-200">
          <div className="text-xs font-medium text-slate-500">
            Remaining to settle
          </div>
          <div
            data-testid="metric-unsettled"
            className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums"
          >
            {formatMoney(calc.totalUnsettledMinor, trip.currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {trip.settlements.length > 0
              ? `${trip.settlements.length} payment${
                  trip.settlements.length === 1 ? '' : 's'
                } already recorded`
              : 'Minimum direct payouts'}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">
            Minimum transfers
          </div>
          <div
            data-testid="metric-transfer-count"
            className="mt-1.5 sm:mt-2 font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums"
          >
            {calc.transfers.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {calc.transfers.length === 0
              ? 'No payments needed'
              : `Down from ${Math.max(calc.expenseCount, calc.transfers.length)} receipts`}
          </div>
        </div>
      </section>

      {!hasExpenses ? (
        /* Empty Trip State */
        <section className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            No receipts logged for {trip.name} yet
          </h2>
          <p className="mt-2 max-w-md mx-auto text-sm text-slate-500">
            Add shared lodging, meals, or transit receipts in any currency and
            choose who participated in each one. Per-person balances and the
            minimum transfers to settle up update automatically.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddExpense}
              disabled={trip.travelers.length === 0}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:bg-slate-300 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Expense
            </button>
            <button
              type="button"
              onClick={() => onNavigate('travelers')}
              className="inline-flex items-center h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Manage Travelers
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Spend Breakdown by Category */}
          <section
            aria-label="Category spend breakdown"
            className="bg-white border border-slate-200 rounded-xl p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Spend by category ({trip.currency})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('receipts')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 self-start sm:self-auto whitespace-nowrap"
              >
                View all receipts
              </button>
            </div>

            <div
              className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex"
              role="img"
              aria-label="Category spend distribution bar"
            >
              {calc.categories
                .filter((cat) => cat.totalMinor > 0)
                .map((cat) => (
                  <div
                    key={cat.category}
                    style={{
                      width: `${(cat.totalMinor / calc.totalSpendMinor) * 100}%`,
                    }}
                    className={`${CATEGORY_BAR_COLORS[cat.category]} first:rounded-l-full last:rounded-r-full`}
                    title={`${cat.label}: ${formatMoney(cat.totalMinor, trip.currency)} (${cat.percentage}%)`}
                  />
                ))}
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {calc.categories.map((cat) => (
                <div key={cat.category} className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`h-2 w-2 rounded-xs shrink-0 ${CATEGORY_BAR_COLORS[cat.category]}`}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-slate-700">
                      {cat.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {cat.percentage}%
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                    {formatMoney(cat.totalMinor, trip.currency)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Two-Column Core Ledger */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Live Per-Person Balances */}
            <section
              aria-label="Live per-person balances"
              className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Live per-person balances
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Paid minus each traveler&apos;s share across participated
                    receipts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('travelers')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  Edit group
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                      <th className="py-3 pl-6 pr-3 font-medium">Traveler</th>
                      <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                        Paid
                      </th>
                      <th className="py-3 px-3 font-medium text-right whitespace-nowrap">
                        Share
                      </th>
                      <th className="py-3 pl-3 pr-6 font-medium text-right whitespace-nowrap">
                        Net balance
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    data-testid="balances-table-body"
                    className="divide-y divide-slate-200 text-sm"
                  >
                    {calc.balances.map((person) => {
                      const isPositive = person.netBalanceMinor > 0;
                      const isNegative = person.netBalanceMinor < 0;
                      const statusText = isPositive
                        ? 'Gets back'
                        : isNegative
                          ? 'Owes'
                          : 'Settled';
                      return (
                        <tr
                          key={person.travelerId}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3.5 pl-6 pr-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                                style={{ backgroundColor: person.color }}
                                aria-hidden="true"
                              >
                                {getInitials(person.name)}
                              </span>
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate">
                                  {person.name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {person.expenseCount}{' '}
                                  {person.expenseCount === 1
                                    ? 'receipt'
                                    : 'receipts'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {formatMoney(person.receiptsPaidMinor, trip.currency)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {formatMoney(person.totalShareMinor, trip.currency)}
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                            <div
                              className={`font-mono font-semibold tabular-nums ${
                                isPositive
                                  ? 'text-emerald-700'
                                  : isNegative
                                    ? 'text-red-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {formatMoney(
                                person.netBalanceMinor,
                                trip.currency,
                                { signed: true }
                              )}
                            </div>
                            <div
                              className={`text-xs ${
                                isPositive
                                  ? 'text-emerald-700'
                                  : isNegative
                                    ? 'text-red-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {statusText}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Minimum Transfers Panel */}
            <section
              aria-label="Minimum transfers to settle up"
              className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Minimum transfers to settle
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Fewest direct payments in {trip.currency} to bring everyone
                    to zero
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('settlement')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  Full plan
                </button>
              </div>

              {calc.transfers.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <div className="mx-auto h-10 w-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
                    <Check className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    Everyone is settled up
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    No transfers remain for this trip.
                  </p>
                </div>
              ) : (
                <ul
                  data-testid="overview-transfers-list"
                  className="divide-y divide-slate-200"
                >
                  {calc.transfers.map((transfer) => (
                    <li
                      key={`${transfer.fromId}_${transfer.toId}`}
                      className="px-6 py-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900 flex-wrap">
                          <span>{transfer.fromName}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{transfer.toName}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {transfer.isAdjustment
                            ? 'Post-settlement adjustment'
                            : 'Direct transfer'}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatMoney(transfer.amountMinor, trip.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRecordSettlement(transfer)}
                          aria-label={`Mark transfer from ${transfer.fromName} to ${transfer.toName} as paid`}
                          className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          Mark Paid
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Recent Receipts Preview */}
          <section
            aria-label="Recent receipts"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                Recent receipts
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('receipts')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                See all {trip.expenses.length} receipts
              </button>
            </div>

            <ul className="divide-y divide-slate-200">
              {recentExpenses.map((expense) => {
                const payerName =
                  travelerNameById.get(expense.paidById) ?? 'Unknown';
                const splitCount = expense.participantIds.length;
                const isForeign = expense.currency !== trip.currency;
                const convertedBaseMinor = convertMinorUnits(
                  expense.amountMinor,
                  expense.currency,
                  trip.currency,
                  trip.exchangeRates,
                  expense.fxRateOverride
                );

                return (
                  <li
                    key={expense.id}
                    className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {expense.photoUrl && (
                        <button
                          type="button"
                          onClick={() => onViewPhoto(expense)}
                          aria-label={`View mobile photo for ${expense.title}`}
                          className="h-11 w-11 rounded-lg overflow-hidden border border-slate-200 shrink-0 hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          <ResilientPhoto
                            src={expense.photoUrl}
                            alt={`Photo for ${expense.title}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditExpense(expense)}
                          className="text-left text-sm font-medium text-slate-900 hover:text-blue-700 transition-colors truncate block max-w-full"
                        >
                          {expense.title}
                        </button>
                        <div className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                          <span>{CATEGORY_LABELS[expense.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortDate(expense.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>Paid by {payerName}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Split {splitCount}{' '}
                            {splitCount === 1 ? 'way' : 'ways'}
                            {expense.splitMode === 'exact' ? ' (exact)' : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatMoney(convertedBaseMinor, trip.currency)}
                      </div>
                      {isForeign && (
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatMoney(expense.amountMinor, expense.currency)}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
