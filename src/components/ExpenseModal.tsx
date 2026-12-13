import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import {
  RECEIPT_PHOTO_ASSETS,
  compressMobileImageFile,
} from '../data/photoAssets';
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
  CURRENCY_CODES,
  CURRENCY_META,
  convertMinorUnits,
  formatMinorForInput,
  formatMoney,
  getCrossRate,
  parseAmountToMinor,
  parseNonNegativeToMinor,
} from '../utils/format';
import { computeExpenseBaseBreakdown } from '../utils/settlement';
import { ResilientPhoto } from './ResilientPhoto';

interface ExpenseModalProps {
  open: boolean;
  baseCurrency: CurrencyCode;
  exchangeRates: Record<CurrencyCode, number>;
  travelers: Traveler[];
  editingExpense: Expense | null;
  hasRecordedSettlements: boolean;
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
  baseCurrency,
  exchangeRates,
  travelers,
  editingExpense,
  hasRecordedSettlements,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const [title, setTitle] = useState('');
  const [receiptCurrency, setReceiptCurrency] =
    useState<CurrencyCode>(baseCurrency);
  const [amountInput, setAmountInput] = useState('');
  const [customFxInput, setCustomFxInput] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('meals');
  const [paidById, setPaidById] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [photoError, setPhotoError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;

    if (editingExpense) {
      setTitle(editingExpense.title);
      setReceiptCurrency(editingExpense.currency);
      setAmountInput(
        formatMinorForInput(editingExpense.amountMinor, editingExpense.currency)
      );
      setCustomFxInput(
        editingExpense.fxRateOverride
          ? String(editingExpense.fxRateOverride)
          : ''
      );
      setCategory(editingExpense.category);
      setPaidById(editingExpense.paidById);
      setDate(editingExpense.date);
      setNote(editingExpense.note ?? '');
      setPhotoUrl(editingExpense.photoUrl ?? '');
      setPhotoError('');
      setSplitMode(editingExpense.splitMode);
      setParticipantIds(editingExpense.participantIds);

      const initialExact: Record<string, string> = {};
      if (
        editingExpense.splitMode === 'exact' &&
        editingExpense.exactSharesMinor
      ) {
        for (const t of travelers) {
          const val = editingExpense.exactSharesMinor[t.id];
          initialExact[t.id] =
            val !== undefined
              ? formatMinorForInput(val, editingExpense.currency)
              : '';
        }
      } else {
        const { originalSharesMinor } = computeExpenseBaseBreakdown(
          editingExpense,
          baseCurrency,
          exchangeRates
        );
        for (const t of travelers) {
          initialExact[t.id] =
            originalSharesMinor[t.id] !== undefined
              ? formatMinorForInput(
                  originalSharesMinor[t.id],
                  editingExpense.currency
                )
              : '';
        }
      }
      setExactInputs(initialExact);
    } else {
      setTitle('');
      setReceiptCurrency(baseCurrency);
      setAmountInput('');
      setCustomFxInput('');
      setCategory('meals');
      setPaidById(travelers[0]?.id ?? '');
      setDate(getTodayIso());
      setNote('');
      setPhotoUrl('');
      setPhotoError('');
      setSplitMode('equal');
      setParticipantIds(travelers.map((t) => t.id));
      const blankExact: Record<string, string> = {};
      for (const t of travelers) blankExact[t.id] = '';
      setExactInputs(blankExact);
    }
    setErrors({});
  }, [open, editingExpense, travelers, baseCurrency, exchangeRates]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const parsedAmountMinor = useMemo(
    () => parseAmountToMinor(amountInput, receiptCurrency),
    [amountInput, receiptCurrency]
  );

  const isForeign = receiptCurrency !== baseCurrency;

  const parsedCustomFx = useMemo(() => {
    const trimmed = customFxInput.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [customFxInput]);

  const effectiveRateToBase = useMemo(() => {
    if (!isForeign) return 1;
    if (typeof parsedCustomFx === 'number' && parsedCustomFx > 0) {
      return parsedCustomFx;
    }
    return getCrossRate(receiptCurrency, baseCurrency, exchangeRates);
  }, [isForeign, parsedCustomFx, receiptCurrency, baseCurrency, exchangeRates]);

  const previewBreakdown = useMemo(() => {
    if (!parsedAmountMinor || participantIds.length === 0) return null;
    const tempExpense: Expense = {
      id: 'preview',
      title: title || 'Preview',
      category,
      currency: receiptCurrency,
      amountMinor: parsedAmountMinor,
      fxRateOverride:
        isForeign && typeof parsedCustomFx === 'number'
          ? parsedCustomFx
          : undefined,
      paidById,
      participantIds,
      splitMode: 'equal',
      date,
    };
    return computeExpenseBaseBreakdown(tempExpense, baseCurrency, exchangeRates);
  }, [
    parsedAmountMinor,
    participantIds,
    title,
    category,
    receiptCurrency,
    isForeign,
    parsedCustomFx,
    paidById,
    date,
    baseCurrency,
    exchangeRates,
  ]);

  const previewConvertedTotal = useMemo(() => {
    if (!parsedAmountMinor || !isForeign) return null;
    return convertMinorUnits(
      parsedAmountMinor,
      receiptCurrency,
      baseCurrency,
      exchangeRates,
      typeof parsedCustomFx === 'number' ? parsedCustomFx : undefined
    );
  }, [
    parsedAmountMinor,
    isForeign,
    receiptCurrency,
    baseCurrency,
    exchangeRates,
    parsedCustomFx,
  ]);

  const exactSumMinor = useMemo(() => {
    let total = 0;
    for (const id of participantIds) {
      const val = parseNonNegativeToMinor(
        exactInputs[id] ?? '',
        receiptCurrency
      );
      if (val !== null) total += val;
    }
    return total;
  }, [participantIds, exactInputs, receiptCurrency]);

  if (!open) return null;

  const toggleParticipant = (id: string) => {
    setParticipantIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (errors.participants) {
      setErrors((prev) => ({ ...prev, participants: '' }));
    }
  };

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setReceiptCurrency(nextCurrency);
    setCustomFxInput('');
    if (errors.amount || errors.exact || errors.fx) {
      setErrors((prev) => ({ ...prev, amount: '', exact: '', fx: '' }));
    }
  };

  const handleSplitModeChange = (nextMode: SplitMode) => {
    setSplitMode(nextMode);
    if (nextMode === 'exact' && previewBreakdown) {
      const seeded: Record<string, string> = { ...exactInputs };
      for (const id of participantIds) {
        if (!seeded[id]) {
          seeded[id] = formatMinorForInput(
            previewBreakdown.originalSharesMinor[id] ?? 0,
            receiptCurrency
          );
        }
      }
      setExactInputs(seeded);
    }
    if (errors.exact) {
      setErrors((prev) => ({ ...prev, exact: '' }));
    }
  };

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const dataUrl = await compressMobileImageFile(file);
      setPhotoUrl(dataUrl);
    } catch {
      setPhotoError('Could not load that image. Try a JPEG or PNG photo.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      nextErrors.title = 'Enter a short description for this receipt.';
    }

    const totalMinor = parseAmountToMinor(amountInput, receiptCurrency);
    if (!totalMinor) {
      nextErrors.amount =
        CURRENCY_META[receiptCurrency].decimals === 0
          ? `Enter a whole-number ${receiptCurrency} amount greater than zero.`
          : `Enter a valid ${receiptCurrency} amount greater than zero.`;
    }

    if (isForeign && customFxInput.trim() !== '' && parsedCustomFx === null) {
      nextErrors.fx = 'Enter a valid positive exchange rate.';
    }

    if (!paidById) {
      nextErrors.paidBy = 'Select who paid this receipt.';
    }

    if (participantIds.length === 0) {
      nextErrors.participants =
        'Select at least one traveler to split this receipt.';
    }

    let exactSharesMinor: Record<string, number> | undefined;
    if (splitMode === 'exact' && totalMinor && participantIds.length > 0) {
      exactSharesMinor = {};
      let sum = 0;
      let hasInvalid = false;

      for (const id of participantIds) {
        const parsed = parseNonNegativeToMinor(
          exactInputs[id] ?? '',
          receiptCurrency
        );
        if (parsed === null) {
          hasInvalid = true;
        } else {
          exactSharesMinor[id] = parsed;
          sum += parsed;
        }
      }

      if (hasInvalid) {
        nextErrors.exact = `Enter valid non-negative ${receiptCurrency} amounts for each share.`;
      } else if (sum !== totalMinor) {
        const diff = totalMinor - sum;
        nextErrors.exact =
          diff > 0
            ? `Exact shares are ${formatMoney(
                diff,
                receiptCurrency
              )} short of the receipt total.`
            : `Exact shares exceed the receipt total by ${formatMoney(
                Math.abs(diff),
                receiptCurrency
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
        currency: receiptCurrency,
        amountMinor: totalMinor!,
        fxRateOverride:
          isForeign && typeof parsedCustomFx === 'number'
            ? parsedCustomFx
            : undefined,
        paidById,
        participantIds,
        splitMode,
        exactSharesMinor: splitMode === 'exact' ? exactSharesMinor : undefined,
        date: date || getTodayIso(),
        note: note.trim() || undefined,
        photoUrl: photoUrl || undefined,
      },
      editingExpense?.id
    );
    onClose();
  };

  const receiptSymbol = CURRENCY_META[receiptCurrency].symbol;
  const amountPlaceholder =
    CURRENCY_META[receiptCurrency].decimals === 0 ? '0' : '0.00';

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
          {editingExpense && hasRecordedSettlements && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              One or more transfers have already been marked paid. When you save
              changes, you will be asked whether to adjust balances or reset
              recorded payments.
            </div>
          )}

          {/* Description */}
          <div>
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

          {/* Currency & Total Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-5">
              <label
                htmlFor="expense-currency"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Receipt currency
              </label>
              <select
                id="expense-currency"
                value={receiptCurrency}
                onChange={(e) =>
                  handleCurrencyChange(e.target.value as CurrencyCode)
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {CURRENCY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                    {code === baseCurrency ? ' · Base' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-7">
              <label
                htmlFor="expense-amount"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Total amount ({receiptCurrency})
              </label>
              <div className="relative">
                <span
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-mono pointer-events-none"
                  aria-hidden="true"
                >
                  {receiptSymbol}
                </span>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode={
                    CURRENCY_META[receiptCurrency].decimals === 0
                      ? 'numeric'
                      : 'decimal'
                  }
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                  }}
                  placeholder={amountPlaceholder}
                  aria-invalid={errors.amount ? 'true' : undefined}
                  className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-200 font-mono text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>
              {errors.amount && (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.amount}
                </p>
              )}
            </div>
          </div>

          {/* Foreign Currency Conversion Preview + Optional Custom FX Override */}
          {isForeign && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600">
                  Converted to {baseCurrency} (1 {receiptCurrency} ={' '}
                  <span className="font-mono tabular-nums text-slate-900">
                    {Number(effectiveRateToBase.toFixed(5))} {baseCurrency}
                  </span>
                  )
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {previewConvertedTotal !== null
                    ? formatMoney(previewConvertedTotal, baseCurrency)
                    : '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="expense-fx-override"
                  className="text-xs text-slate-500"
                >
                  Custom FX rate override (optional)
                </label>
                <input
                  id="expense-fx-override"
                  type="text"
                  inputMode="decimal"
                  value={customFxInput}
                  onChange={(e) => {
                    setCustomFxInput(e.target.value);
                    if (errors.fx) setErrors((p) => ({ ...p, fx: '' }));
                  }}
                  placeholder={Number(
                    getCrossRate(
                      receiptCurrency,
                      baseCurrency,
                      exchangeRates
                    ).toFixed(5)
                  ).toString()}
                  className="w-32 h-8 px-2.5 rounded-md border border-slate-200 bg-white font-mono text-xs text-right tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>
              {errors.fx && (
                <p role="alert" className="text-xs text-red-700">
                  {errors.fx}
                </p>
              )}
            </div>
          )}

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
                  Who participated ({participantIds.length} of {travelers.length}
                  )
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
                const origShare =
                  previewBreakdown?.originalSharesMinor[traveler.id];
                const baseShare =
                  previewBreakdown?.baseSharesMinor[traveler.id];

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
                      <div className="text-right font-mono text-xs tabular-nums shrink-0">
                        {checked && origShare !== undefined ? (
                          <>
                            <span className="text-slate-700">
                              {formatMoney(origShare, receiptCurrency)}
                            </span>
                            {isForeign && baseShare !== undefined && (
                              <span className="text-slate-400 ml-1.5">
                                ({formatMoney(baseShare, baseCurrency)})
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    ) : (
                      <div className="relative w-32 shrink-0">
                        <span
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono pointer-events-none"
                          aria-hidden="true"
                        >
                          {receiptSymbol}
                        </span>
                        <input
                          type="text"
                          inputMode={
                            CURRENCY_META[receiptCurrency].decimals === 0
                              ? 'numeric'
                              : 'decimal'
                          }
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
                          placeholder={amountPlaceholder}
                          className="w-full h-8 pl-8 pr-2 rounded-md border border-slate-200 font-mono text-xs text-right tabular-nums text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-blue-700 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {splitMode === 'equal' && parsedAmountMinor && participantIds.length > 1 && (
              <p className="mt-1.5 text-xs text-slate-500">
                Rounded to the smallest {receiptCurrency} unit with zero
                unaccounted remainder (non-payers assigned extra unit first).
              </p>
            )}

            {splitMode === 'exact' && parsedAmountMinor && (
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-500">Assigned total</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    exactSumMinor === parsedAmountMinor
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {formatMoney(exactSumMinor, receiptCurrency)} /{' '}
                  {formatMoney(parsedAmountMinor, receiptCurrency)}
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

          {/* Mobile Receipt Photo Attachment */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">
                Receipt photo (mobile)
              </span>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                  aria-label="Upload or capture mobile receipt photo"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Snap / upload
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="inline-flex items-center gap-1 h-8 px-2 rounded-md text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            </div>

            {photoUrl && (
              <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <ResilientPhoto
                  src={photoUrl}
                  alt="Attached receipt photo preview"
                  className="h-16 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                />
                <div className="text-xs text-slate-600 min-w-0">
                  <div className="font-medium text-slate-900">
                    Mobile photo attached
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Visible in Receipts ledger and trip photo roll
                  </div>
                </div>
              </div>
            )}

            <div>
              <span className="block text-[11px] text-slate-500 mb-1.5">
                Or pick a trip mobile photo asset:
              </span>
              <div className="grid grid-cols-5 gap-2">
                {RECEIPT_PHOTO_ASSETS.map((asset) => {
                  const selected = photoUrl === asset.src;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() =>
                        setPhotoUrl(selected ? '' : asset.src)
                      }
                      aria-pressed={selected}
                      aria-label={`Select photo ${asset.label}`}
                      className={`relative aspect-[3/4] rounded-lg overflow-hidden border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                        selected
                          ? 'border-blue-700 ring-2 ring-blue-700/20'
                          : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <ResilientPhoto
                        src={asset.src}
                        alt={asset.alt}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {photoError && (
              <p role="alert" className="text-xs text-red-700">
                {photoError}
              </p>
            )}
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
