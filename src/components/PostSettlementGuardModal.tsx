import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface PostSettlementGuardModalProps {
  open: boolean;
  action: 'edit' | 'delete';
  expenseTitle: string;
  recordedCount: number;
  onCancel: () => void;
  onKeepPaymentsAndApply: () => void;
  onResetPaymentsAndApply: () => void;
}

export function PostSettlementGuardModal({
  open,
  action,
  expenseTitle,
  recordedCount,
  onCancel,
  onKeepPaymentsAndApply,
  onResetPaymentsAndApply,
}: PostSettlementGuardModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const isDelete = action === 'delete';
  const verb = isDelete ? 'Delete' : 'Save changes to';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-settlement-guard-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle
              className="h-5 w-5 text-amber-600 shrink-0"
              aria-hidden="true"
            />
            <h2
              id="post-settlement-guard-title"
              className="text-base font-semibold text-slate-900 truncate"
            >
              Transfers already marked paid
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel receipt change"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-slate-700">
            {recordedCount} settlement{' '}
            {recordedCount === 1 ? 'payment has' : 'payments have'} already been
            recorded for this trip. Choose how to handle existing payments when
            you {isDelete ? 'delete' : 'update'}{' '}
            <span className="font-medium text-slate-900">{expenseTitle}</span>:
          </p>

          <div className="space-y-2.5 text-xs text-slate-600">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="font-medium text-slate-900">
                Keep recorded payments &amp; adjust balances
              </div>
              <p className="mt-0.5">
                Preserves money already sent. If anyone overpaid, Waybill
                automatically adds a refund or adjustment transfer to the settle-up
                plan.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="font-medium text-slate-900">
                Reset recorded payments &amp; recalculate fresh
              </div>
              <p className="mt-0.5">
                Clears all {recordedCount} marked payment
                {recordedCount === 1 ? '' : 's'} so the group can settle cleanly
                from the updated receipt totals.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex flex-col gap-2">
          <button
            type="button"
            onClick={onKeepPaymentsAndApply}
            className="w-full h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            {verb} receipt &amp; keep payments
          </button>
          <button
            type="button"
            onClick={onResetPaymentsAndApply}
            className={`w-full h-10 px-4 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap ${
              isDelete
                ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {verb} receipt &amp; reset payments
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full h-9 px-4 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
