import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Expense, ExpenseCategory, Trip } from '../types/trip';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  convertMinorUnits,
  formatMoney,
  formatShortDate,
} from '../utils/format';
import { computeExpenseBaseBreakdown } from '../utils/settlement';

interface ReceiptsViewProps {
  trip: Trip;
  onOpenAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

type CategoryFilter = 'all' | ExpenseCategory;

export function ReceiptsView({
  trip,
  onOpenAddExpense,
  onEditExpense,
  onDeleteExpense,
}: ReceiptsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const travelerNameById = useMemo(
    () => new Map(trip.travelers.map((t) => [t.id, t.name])),
    [trip.travelers]
  );

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...trip.expenses]
      .filter((exp) => {
        if (categoryFilter !== 'all' && exp.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        const payerName = (
          travelerNameById.get(exp.paidById) ?? ''
        ).toLowerCase();
        const participantNames = exp.participantIds
          .map((id) => (travelerNameById.get(id) ?? '').toLowerCase())
          .join(' ');
        return (
          exp.title.toLowerCase().includes(q) ||
          exp.currency.toLowerCase().includes(q) ||
          (exp.note ?? '').toLowerCase().includes(q) ||
          payerName.includes(q) ||
          participantNames.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [trip.expenses, categoryFilter, searchQuery, travelerNameById]);

  const filteredTotalBaseMinor = filteredExpenses.reduce(
    (sum, e) =>
      sum +
      convertMinorUnits(
        e.amountMinor,
        e.currency,
        trip.currency,
        trip.exchangeRates,
        e.fxRateOverride
      ),
    0
  );

  const filterOptions: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: 'All' },
    ...CATEGORY_ORDER.map((cat) => ({ id: cat, label: CATEGORY_LABELS[cat] })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Receipts ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {filteredExpenses.length} of {trip.expenses.length}{' '}
            {trip.expenses.length === 1 ? 'receipt' : 'receipts'}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums text-slate-700 font-medium">
              {formatMoney(filteredTotalBaseMinor, trip.currency)}
            </span>{' '}
            ({trip.currency})
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter receipts by category"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
        >
          {filterOptions.map((opt) => {
            const active = categoryFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategoryFilter(opt.id)}
                className={`h-8 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="receipt-search" className="sr-only">
            Search receipts
          </label>
          <input
            id="receipt-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search receipts, currency, or friends..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>
      </div>

      {/* Ledger Surface */}
      {trip.expenses.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No receipts added yet
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Log your first shared hotel, dinner, or transit ticket to start
            splitting costs across the group.
          </p>
          <button
            type="button"
            onClick={onOpenAddExpense}
            disabled={trip.travelers.length === 0}
            className="mt-5 inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 disabled:bg-slate-300 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add First Expense
          </button>
        </section>
      ) : filteredExpenses.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No receipts match your current filter
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setSearchQuery('');
            }}
            className="mt-3 text-xs font-medium text-blue-700 hover:text-blue-800"
          >
            Reset filters
          </button>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <ul data-testid="receipts-list" className="divide-y divide-slate-200">
            {filteredExpenses.map((expense) => {
              const payerName =
                travelerNameById.get(expense.paidById) ?? 'Unknown';
              const isExpanded = expandedId === expense.id;
              const isForeign = expense.currency !== trip.currency;
              const breakdown = computeExpenseBaseBreakdown(
                expense,
                trip.currency,
                trip.exchangeRates
              );
              const splitCount = expense.participantIds.length;

              return (
                <li key={expense.id} className="bg-white">
                  <div className="px-4 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : expense.id)
                        }
                        aria-expanded={isExpanded}
                        aria-label={`${
                          isExpanded ? 'Collapse' : 'Expand'
                        } split breakdown for ${expense.title}`}
                        className="mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900">
                          {expense.title}
                        </div>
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
                            {expense.splitMode === 'exact'
                              ? ' (exact amounts)'
                              : ''}
                          </span>
                          {isForeign && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">
                                {expense.currency}
                                {expense.fxRateOverride ? ' (custom FX)' : ''}
                              </span>
                            </>
                          )}
                        </div>
                        {expense.note && (
                          <p className="mt-1 text-xs text-slate-500">
                            {expense.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatMoney(breakdown.baseTotalMinor, trip.currency)}
                        </div>
                        {isForeign && (
                          <div className="font-mono text-xs text-slate-500 tabular-nums">
                            {formatMoney(expense.amountMinor, expense.currency)}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditExpense(expense)}
                          aria-label={`Edit ${expense.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(expense)}
                          aria-label={`Delete ${expense.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Per-Person Share Breakdown */}
                  {isExpanded && (
                    <div className="px-4 sm:px-6 pb-4 pl-14 sm:pl-16 border-t border-slate-100 bg-slate-50/60">
                      <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500 mb-2">
                        <span>
                          Per-person shares ({splitCount} participating · exact
                          smallest-unit sum)
                        </span>
                        <span className="font-mono tabular-nums text-slate-700">
                          Total:{' '}
                          {formatMoney(breakdown.baseTotalMinor, trip.currency)}
                          {isForeign
                            ? ` (${formatMoney(
                                expense.amountMinor,
                                expense.currency
                              )})`
                            : ''}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs">
                        {expense.participantIds.map((pid) => {
                          const name = travelerNameById.get(pid) ?? 'Unknown';
                          const baseShare = breakdown.baseSharesMinor[pid] ?? 0;
                          const origShare =
                            breakdown.originalSharesMinor[pid] ?? 0;
                          const isPayer = pid === expense.paidById;
                          return (
                            <div
                              key={pid}
                              className="flex items-center justify-between py-1 border-b border-slate-200/70"
                            >
                              <span className="text-slate-700 truncate pr-2">
                                {name}
                                {isPayer ? ' (payer)' : ''}
                              </span>
                              <span className="font-mono text-slate-900 tabular-nums shrink-0">
                                {formatMoney(baseShare, trip.currency)}
                                {isForeign && (
                                  <span className="text-slate-400 ml-1">
                                    ({formatMoney(origShare, expense.currency)})
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
