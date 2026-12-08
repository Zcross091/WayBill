import { useState } from 'react';
import { ArrowRight, Check, Copy, Download, RotateCcw, X } from 'lucide-react';
import type {
  SettlementTransfer,
  Trip,
  TripCalculation,
} from '../types/trip';
import {
  convertMinorUnits,
  formatMinorForInput,
  formatMoney,
  formatShortDate,
} from '../utils/format';
import { buildSettlementShareText } from '../utils/settlement';

interface SettlementViewProps {
  trip: Trip;
  calc: TripCalculation;
  onRecordSettlement: (transfer: SettlementTransfer) => void;
  onUndoSettlement: (settlementId: string) => void;
  onDismissPostSettlementNotice: () => void;
}

export function SettlementView({
  trip,
  calc,
  onRecordSettlement,
  onUndoSettlement,
  onDismissPostSettlementNotice,
}: SettlementViewProps) {
  const [copied, setCopied] = useState(false);

  const travelerNameById = new Map(trip.travelers.map((t) => [t.id, t.name]));

  const handleCopySummary = async () => {
    const text = buildSettlementShareText(trip, calc);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Date',
      'Title',
      'Category',
      'Paid By',
      'Original Amount',
      'Currency',
      `Converted (${trip.currency})`,
      'Split Mode',
      'Participants',
    ];
    const rows = trip.expenses.map((e) => {
      const payer = travelerNameById.get(e.paidById) ?? '';
      const people = e.participantIds
        .map((id) => travelerNameById.get(id) ?? '')
        .join('; ');
      const converted = convertMinorUnits(
        e.amountMinor,
        e.currency,
        trip.currency,
        trip.exchangeRates,
        e.fxRateOverride
      );
      return [
        e.date,
        `"${e.title.replace(/"/g, '""')}"`,
        e.category,
        `"${payer.replace(/"/g, '""')}"`,
        formatMinorForInput(e.amountMinor, e.currency),
        e.currency,
        formatMinorForInput(converted, trip.currency),
        e.splitMode,
        `"${people.replace(/"/g, '""')}"`,
      ].join(',');
    });

    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-receipts.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Settlement plan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Optimized direct transfers in {trip.currency} to settle all balances
            with the fewest payments possible.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {copied ? (
              <>
                <Check
                  className="h-4 w-4 text-emerald-700"
                  aria-hidden="true"
                />
                Copied Summary
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy Summary
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={trip.expenses.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Post-Settlement Change Notice */}
      {trip.lastPostSettlementChange && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-start justify-between gap-4"
        >
          <p className="text-sm text-amber-950">
            <span className="font-medium">
              Updated after recorded payments:
            </span>{' '}
            &ldquo;{trip.lastPostSettlementChange.expenseTitle}&rdquo; was{' '}
            {trip.lastPostSettlementChange.action}. Any resulting refund or
            top-up transfer is shown below, or you can undo individual recorded
            payments.
          </p>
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

      {/* Suggested Minimum Transfers */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pending transfers ({calc.transfers.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total remaining to move:{' '}
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                {formatMoney(calc.totalUnsettledMinor, trip.currency)}
              </span>
            </p>
          </div>
        </div>

        {calc.transfers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto h-11 w-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
              <Check className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              All balances are settled
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Every traveler&apos;s net balance is currently{' '}
              {formatMoney(0, trip.currency)}.
            </p>
          </div>
        ) : (
          <ul
            data-testid="settlement-transfers-list"
            className="divide-y divide-slate-200"
          >
            {calc.transfers.map((transfer, index) => (
              <li
                key={`${transfer.fromId}_${transfer.toId}`}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <span className="font-mono text-xs text-slate-400 tabular-nums w-5 shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 flex-wrap">
                      <span>{transfer.fromName}</span>
                      <ArrowRight
                        className="h-4 w-4 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{transfer.toName}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {transfer.fromName} sends{' '}
                      <span className="font-mono tabular-nums text-slate-700">
                        {formatMoney(transfer.amountMinor, trip.currency)}
                      </span>{' '}
                      to {transfer.toName}
                      {transfer.isAdjustment && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-amber-700 font-medium">
                            Post-settlement adjustment
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pl-9 sm:pl-0 shrink-0">
                  <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatMoney(transfer.amountMinor, trip.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRecordSettlement(transfer)}
                    aria-label={`Mark transfer from ${transfer.fromName} to ${transfer.toName} as paid`}
                    className="h-9 px-3.5 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    Mark Paid
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recorded Settlements History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Recorded payments ({trip.settlements.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Payments marked as paid automatically update every traveler&apos;s
            live net balance
          </p>
        </div>

        {trip.settlements.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-500">
            No settlement payments have been recorded yet. Click &ldquo;Mark
            Paid&rdquo; on a pending transfer above once friends send each other
            money.
          </div>
        ) : (
          <ul
            data-testid="recorded-settlements-list"
            className="divide-y divide-slate-200"
          >
            {trip.settlements.map((item) => {
              const fromName = travelerNameById.get(item.fromId) ?? 'Unknown';
              const toName = travelerNameById.get(item.toId) ?? 'Unknown';
              const isForeignSettlement = item.currency !== trip.currency;
              const baseConverted = convertMinorUnits(
                item.amountMinor,
                item.currency,
                trip.currency,
                trip.exchangeRates
              );
              return (
                <li
                  key={item.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      {fromName} paid {toName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Recorded {formatShortDate(item.date)}
                      {isForeignSettlement && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {formatMoney(item.amountMinor, item.currency)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      {formatMoney(baseConverted, trip.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUndoSettlement(item.id)}
                      aria-label={`Undo payment from ${fromName} to ${toName}`}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Undo
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
