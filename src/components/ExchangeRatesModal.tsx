import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { CurrencyCode } from '../types/trip';
import {
  CURRENCY_CODES,
  CURRENCY_META,
  createDefaultExchangeRates,
  getCrossRate,
} from '../utils/format';

interface ExchangeRatesModalProps {
  open: boolean;
  baseCurrency: CurrencyCode;
  exchangeRates: Record<CurrencyCode, number>;
  usedCurrencies: CurrencyCode[];
  onClose: () => void;
  onSaveRates: (nextRates: Record<CurrencyCode, number>) => void;
}

export function ExchangeRatesModal({
  open,
  baseCurrency,
  exchangeRates,
  usedCurrencies,
  onClose,
  onSaveRates,
}: ExchangeRatesModalProps) {
  const [inputs, setInputs] = useState<Record<CurrencyCode, string>>(
    {} as Record<CurrencyCode, string>
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const next: Record<CurrencyCode, string> = {} as Record<CurrencyCode, string>;
    for (const code of CURRENCY_CODES) {
      if (code === baseCurrency) {
        next[code] = '1';
      } else {
        // Show "1 [code] = X [baseCurrency]" — intuitive for travelers reading a receipt in `code`
        const rateToBase = getCrossRate(code, baseCurrency, exchangeRates);
        next[code] = Number(rateToBase.toFixed(6)).toString();
      }
    }
    setInputs(next);
    setError('');
  }, [open, baseCurrency, exchangeRates]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const otherCurrencies = CURRENCY_CODES.filter((c) => c !== baseCurrency);
  // Show currencies currently used in trip receipts first
  const orderedCurrencies = [
    ...otherCurrencies.filter((c) => usedCurrencies.includes(c)),
    ...otherCurrencies.filter((c) => !usedCurrencies.includes(c)),
  ];

  const handleResetDefaults = () => {
    const defaults = createDefaultExchangeRates();
    const next: Record<CurrencyCode, string> = {} as Record<CurrencyCode, string>;
    for (const code of CURRENCY_CODES) {
      if (code === baseCurrency) {
        next[code] = '1';
      } else {
        const rateToBase = getCrossRate(code, baseCurrency, defaults);
        next[code] = Number(rateToBase.toFixed(6)).toString();
      }
    }
    setInputs(next);
    setError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    // Reconstruct units-per-USD table from entered "1 [code] = rate [baseCurrency]" values.
    // Let basePerUsd stay anchored to existing basePerUsd (or 1 if USD).
    const basePerUsd =
      baseCurrency === 'USD'
        ? 1
        : exchangeRates[baseCurrency] > 0
          ? exchangeRates[baseCurrency]
          : CURRENCY_META[baseCurrency].defaultPerUsd;

    const parsedToBase: Partial<Record<CurrencyCode, number>> = {
      [baseCurrency]: 1,
    };

    for (const code of otherCurrencies) {
      const val = Number((inputs[code] ?? '').trim());
      if (!Number.isFinite(val) || val <= 0) {
        setError(`Enter a valid positive exchange rate for ${code}.`);
        return;
      }
      parsedToBase[code] = val;
    }

    // If baseCurrency !== 'USD', determine actual basePerUsd from the user's USD -> base rate!
    // Since 1 USD = parsedToBase['USD'] units of baseCurrency, basePerUsd === parsedToBase['USD'].
    const effectiveBasePerUsd =
      baseCurrency === 'USD' ? 1 : parsedToBase.USD ?? basePerUsd;

    const nextPerUsd = {} as Record<CurrencyCode, number>;
    nextPerUsd.USD = 1;
    nextPerUsd[baseCurrency] = effectiveBasePerUsd;

    for (const code of otherCurrencies) {
      if (code === 'USD') continue;
      // rateToBase = effectiveBasePerUsd / codePerUsd  =>  codePerUsd = effectiveBasePerUsd / rateToBase
      nextPerUsd[code] = effectiveBasePerUsd / parsedToBase[code]!;
    }

    onSaveRates(nextPerUsd);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fx-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg max-h-[88vh] flex flex-col bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="fx-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Exchange rates
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Settlement currency: {CURRENCY_META[baseCurrency].label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exchange rates modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="overflow-y-auto px-6 py-5 space-y-4"
        >
          <p className="text-xs text-slate-600">
            Foreign-currency receipts convert into {baseCurrency} using these
            rates unless a receipt sets its own custom rate override.
          </p>

          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
            {orderedCurrencies.map((code) => {
              const meta = CURRENCY_META[code];
              const isUsed = usedCurrencies.includes(code);
              return (
                <div
                  key={code}
                  className="px-4 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <label
                      htmlFor={`fx-rate-${code}`}
                      className="text-sm font-medium text-slate-900 block"
                    >
                      1 {code} to {baseCurrency}
                    </label>
                    <span className="text-xs text-slate-500">
                      {meta.name}
                      {isUsed ? ' · Used in trip' : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      id={`fx-rate-${code}`}
                      type="text"
                      inputMode="decimal"
                      value={inputs[code] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setInputs((prev) => ({ ...prev, [code]: val }));
                        if (error) setError('');
                      }}
                      className="w-32 h-9 px-2.5 rounded-lg border border-slate-200 font-mono text-sm text-right tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                    />
                    <span className="font-mono text-xs text-slate-500 w-8">
                      {baseCurrency}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset defaults
            </button>

            <div className="flex items-center gap-2.5">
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
                Save Rates
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
