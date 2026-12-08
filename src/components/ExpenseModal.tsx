import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  SplitMode,
  Traveler,
} from '../types/trip';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  CURRENCY_META,
  formatCentsForInput,
  formatMoney,
  parseAmountToCents,
  parseNonNegativeToCents,
} from '../utils/format';
import { computeExpenseShares } from '../utils/settlement';

interface ExpenseModalProps {
  open: boolean;
  currency: CurrencyCode;
  travelers: Traveler[];
  editingExpense: Expense | null;
  onClose: () => void;
  onSave: (expenseData: Omit<Expense, 'id'>, existingId?: string) => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ExpenseModal({
  open,
  currency,
  travelers,
  editingExpense,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('meals');
  const [paidById, setPaidById] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;

    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountInput(formatCentsForInput(editingExpense.amountCents));
      setCategory(editingExpense.category);
      setPaidById(editingExpense.paidById);
      setDate(editingExpense.date);
      setNote(editingExpense.note ?? '');
      setSplitMode(editingExpense.splitMode);
      setParticipantIds(editingExpense.participantIds);

      const initialExact: Record<string, string> = {};
      if (editingExpense.splitMode === 'exact' && editingExpense.exactSharesCents) {
        for (const t of travelers) {
          const val = editingExpense.exactSharesCents[t.id];
          initialExact[t.id] = val !== undefined ? formatCentsForInput(val) : '';
        }
      } else {
        const shares = computeExpenseShares(editingExpense);
        for (const t of travelers) {
          initialExact[t.id] =
            shares[t.id] !== undefined ? formatCentsForInput(shares[t.id]) : '';
        }
      }
      setExactInputs(initialExact);
    } else {
      setTitle('');
      setAmountInput('');
      setCategory('meals');
      setPaidById(travelers[0]?.id ?? '');
      setDate(getTodayIso());
      setNote('');
      setSplitMode('equal');
      setParticipantIds(travelers.map((t) => t.id));
      const blankExact: Record<string, string> = {};
      for (const t of travelers) blankExact[t.id] = '';
      setExactInputs(blankExact);
    }
    setErrors({});
  }, [open, editingExpense, travelers]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const parsedAmountCents = useMemo(
    () => parseAmountToCents(amountInput),
    [amountInput]
  );

  // Live equal share preview
  const previewShares = useMemo(() => {
    if (!parsedAmountCents || participantIds.length === 0) return {};
    return computeExpenseShares({
      id: 'preview',
      title: title || 'Preview',
      category,
      amountCents: parsedAmountCents,
      paidById,
      participantIds,
      splitMode: 'equal',
      date,
    });
  }, [parsedAmountCents, participantIds, title, category, paidById, date]);

  const exactSumCents = useMemo(() => {
    let total = 0;
    for (const id of participantIds) {
      const val = parseNonNegativeToCents(exactInputs[id] ?? '');
      if (val !== null) total += val;
    }
    return total;
  }, [participantIds, exactInputs]);

  if (!open) return null;

  const toggleParticipant = (id: string) => {
    setParticipantIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (errors.participants) {
      setErrors((prev) => ({ ...prev, participants: '' }));
    }
  };

  const handleSplitModeChange = (nextMode: SplitMode) => {
    setSplitMode(nextMode);
    if (nextMode === 'exact' && parsedAmountCents && participantIds.length > 0) {
      const equalShares = computeExpenseShares({
        id: 'seed_exact',
        title: title || 'Seed',
        category,
        amountCents: parsedAmountCents,
        paidById,
        participantIds,
        splitMode: 'equal',
        date,
      });
      const seeded: Record<string, string> = { ...exactInputs };
      for (const id of participantIds) {
        if (!seeded[id]) {
          seeded[id] = formatCentsForInput(equalShares[id] ?? 0);
        }
      }
      setExactInputs(seeded);
    }
    if (errors.exact) {
      setErrors((prev) => ({ ...prev, exact: '' }));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      nextErrors.title = 'Enter a short description for this receipt.';
    }

    const totalCents = parseAmountToCents(amountInput);
    if (!totalCents) {
      nextErrors.amount = 'Enter a valid amount greater than zero.';
    }

    if (!paidById) {
      nextErrors.paidBy = 'Select who paid this receipt.';
    }

    if (participantIds.length === 0) {
      nextErrors.participants = 'Select at least one traveler to split this receipt.';
    }

    let exactSharesCents: Record<string, number> | undefined;
    if (splitMode === 'exact' && totalCents && participantIds.length > 0) {
      exactSharesCents = {};
      let sum = 0;
      let hasInvalid = false;

      for (const id of participantIds) {
        const parsed = parseNonNegativeToCents(exactInputs[id] ?? '');
        if (parsed === null) {
          hasInvalid = true;
        } else {
          exactSharesCents[id] = parsed;
          sum += parsed;
        }
      }

      if (hasInvalid) {
        nextErrors.exact = 'Enter valid non-negative numbers for each exact share.';
      } else if (sum !== totalCents) {
        const diff = totalCents - sum;
        nextErrors.exact =
          diff > 0
            ? `Exact shares are ${formatMoney(diff, currency)} short of the receipt total.`
            : `Exact shares exceed the receipt total by ${formatMoney(
                Math.abs(diff),
                currency
              )}.`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave(
      {
        title: trimmedTitle,
        category,
        amountCents: totalCents!,
        paidById,
        participantIds,
        splitMode,
        exactSharesCents: splitMode === 'exact' ? exactSharesCents : undefined,
        date: date || getTodayIso(),
        note: note.trim() || undefined,
      },
      editingExpense?.id
    );
    onClose();
  };

  const currencySymbol = CURRENCY_META[currency].symbol;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl max-h-[90vh] flex flex-col bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2
            id="expense-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            {editingExpense ? 'Edit receipt' : 'Add shared receipt'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="overflow-y-auto px-6 py-5 space-y-5"
        >
          {/* Description & Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <label
                htmlFor="expense-title"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Receipt description
              </label>
              <input
                id="expense-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((p) => ({ ...p, title: '' }));
                }}
                placeholder="e.g. Kyoto Station Shinkansen"
                aria-invalid={errors.title ? 'true' : undefined}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="expense-amount"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Total amount ({currency})
              </label>
              <div className="relative">
                <span
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-mono pointer-events-none"
                  aria-hidden="true"
                >
                  {currencySymbol}
                </span>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                  }}
                  placeholder="0.00"
                  aria-invalid={errors.amount ? 'true' : undefined}
                  className="w-full h-10 pl-8 pr-3 rounded-lg border border-slate-200 font-mono text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>
              {errors.amount && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.amount}
                </p>
              )}
            </div>
          </div>

          {/* Category Segmented Picker */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Category
            </span>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {CATEGORY_ORDER.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={active}
                    className={`h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payer & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="expense-payer"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Paid by
              </label>
              <select
                id="expense-payer"
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {travelers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {errors.paidBy && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.paidBy}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="expense-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Receipt date
              </label>
              <input
                id="expense-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          {/* Participants & Split Mode */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <span className="text-xs font-medium text-slate-700">
                  Who participated ({participantIds.length} of {travelers.length})
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => handleSplitModeChange('equal')}
                    aria-pressed={splitMode === 'equal'}
                    className={`h-7 px-2.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      splitMode === 'equal'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Equal
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSplitModeChange('exact')}
                    aria-pressed={splitMode === 'exact'}
                    className={`h-7 px-2.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      splitMode === 'exact'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Exact amounts
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setParticipantIds(travelers.map((t) => t.id))
                    }
                    className="font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                  >
                    All
                  </button>
                  <span className="text-slate-300" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => setParticipantIds([])}
                    className="font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap"
                  >
                    None
                  </button>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              {travelers.map((traveler) => {
                const checked = participantIds.includes(traveler.id);
                return (
                  <div
                    key={traveler.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <label
                      htmlFor={`participant-${traveler.id}`}
                      className="flex items-center gap-3 text-sm text-slate-900 cursor-pointer select-none min-w-0 flex-1"
                    >
                      <input
                        id={`participant-${traveler.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleParticipant(traveler.id)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                      />
                      <span className="truncate">{traveler.name}</span>
                    </label>

                    {splitMode === 'equal' ? (
                      <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                        {checked && parsedAmountCents
                          ? formatMoney(previewShares[traveler.id] ?? 0, currency)
                          : '—'}
                      </span>
                    ) : (
                      <div className="relative w-28 shrink-0">
                        <span
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono pointer-events-none"
                          aria-hidden="true"
                        >
                          {currencySymbol}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          disabled={!checked}
                          aria-label={`Exact share for ${traveler.name}`}
                          value={checked ? exactInputs[traveler.id] ?? '' : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExactInputs((prev) => ({
                              ...prev,
                              [traveler.id]: val,
                            }));
                            if (errors.exact) {
                              setErrors((p) => ({ ...p, exact: '' }));
                            }
                          }}
                          placeholder="0.00"
                          className="w-full h-8 pl-6 pr-2 rounded-md border border-slate-200 font-mono text-xs text-right tabular-nums text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-blue-700 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {splitMode === 'exact' && parsedAmountCents && (
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-500">Assigned total</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    exactSumCents === parsedAmountCents
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {formatMoney(exactSumCents, currency)} /{' '}
                  {formatMoney(parsedAmountCents, currency)}
                </span>
              </div>
            )}

            {errors.participants && (
              <p role="alert" className="mt-1.5 text-xs text-red-700">
                {errors.participants}
              </p>
            )}
            {errors.exact && (
              <p role="alert" className="mt-1.5 text-xs text-red-700">
                {errors.exact}
              </p>
            )}
          </div>

          {/* Optional Note */}
          <div>
            <label
              htmlFor="expense-note"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Note (optional)
            </label>
            <input
              id="expense-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Receipt #412, included tax and tip"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              {editingExpense ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
