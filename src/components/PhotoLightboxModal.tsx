import { useEffect } from 'react';
import { Pencil, X } from 'lucide-react';
import type { Expense, Trip } from '../types/trip';
import {
  CATEGORY_LABELS,
  convertMinorUnits,
  formatMoney,
  formatShortDate,
} from '../utils/format';
import { ResilientPhoto } from './ResilientPhoto';

interface PhotoLightboxModalProps {
  expense: Expense | null;
  trip: Trip;
  onClose: () => void;
  onEditExpense?: (expense: Expense) => void;
}

export function PhotoLightboxModal({
  expense,
  trip,
  onClose,
  onEditExpense,
}: PhotoLightboxModalProps) {
  useEffect(() => {
    if (!expense) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expense, onClose]);

  if (!expense || !expense.photoUrl) return null;

  const payerName =
    trip.travelers.find((t) => t.id === expense.paidById)?.name ?? 'Unknown';
  const isForeign = expense.currency !== trip.currency;
  const convertedBaseMinor = convertMinorUnits(
    expense.amountMinor,
    expense.currency,
    trip.currency,
    trip.exchangeRates,
    expense.fxRateOverride
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-lightbox-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="photo-lightbox-title"
              className="text-sm sm:text-base font-semibold text-slate-900 truncate"
            >
              {expense.title}
            </h2>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {CATEGORY_LABELS[expense.category]}
              <span aria-hidden="true"> · </span>
              {formatShortDate(expense.date)}
              <span aria-hidden="true"> · </span>
              Paid by {payerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo preview"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Portrait Mobile Photo Viewport */}
        <div className="bg-slate-950 flex items-center justify-center overflow-y-auto p-3 sm:p-4">
          <ResilientPhoto
            src={expense.photoUrl}
            alt={`Mobile receipt photo for ${expense.title}`}
            fallbackLabel={expense.title}
            loading="eager"
            className="w-full max-w-[360px] aspect-[3/4] object-cover rounded-xl shadow-lg"
          />
        </div>

        {/* Footer Details & Quick Edit */}
        <div className="px-4 sm:px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {formatMoney(convertedBaseMinor, trip.currency)}
              {isForeign && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  ({formatMoney(expense.amountMinor, expense.currency)})
                </span>
              )}
            </div>
            {expense.note && (
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {expense.note}
              </p>
            )}
          </div>

          {onEditExpense && (
            <button
              type="button"
              onClick={() => {
                const target = expense;
                onClose();
                onEditExpense(target);
              }}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit receipt
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
