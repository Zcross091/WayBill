import type { CurrencyCode, ExpenseCategory } from '../types/trip';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  name: string;
  decimals: number;
  /** Default units of this currency equal to 1 USD */
  defaultPerUsd: number;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  USD: {
    code: 'USD',
    symbol: '$',
    label: 'USD ($)',
    name: 'US Dollar',
    decimals: 2,
    defaultPerUsd: 1,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    label: 'EUR (€)',
    name: 'Euro',
    decimals: 2,
    defaultPerUsd: 0.92,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    label: 'GBP (£)',
    name: 'British Pound',
    decimals: 2,
    defaultPerUsd: 0.79,
  },
  JPY: {
    code: 'JPY',
    symbol: '¥',
    label: 'JPY (¥)',
    name: 'Japanese Yen',
    decimals: 0,
    defaultPerUsd: 154,
  },
  CAD: {
    code: 'CAD',
    symbol: 'CA$',
    label: 'CAD (CA$)',
    name: 'Canadian Dollar',
    decimals: 2,
    defaultPerUsd: 1.38,
  },
  CHF: {
    code: 'CHF',
    symbol: 'CHF ',
    label: 'CHF',
    name: 'Swiss Franc',
    decimals: 2,
    defaultPerUsd: 0.88,
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    label: 'AUD (A$)',
    name: 'Australian Dollar',
    decimals: 2,
    defaultPerUsd: 1.54,
  },
  MXN: {
    code: 'MXN',
    symbol: 'MX$',
    label: 'MXN (MX$)',
    name: 'Mexican Peso',
    decimals: 2,
    defaultPerUsd: 19.5,
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    label: 'INR (₹)',
    name: 'Indian Rupee',
    decimals: 2,
    defaultPerUsd: 86.5,
  },
};

export const CURRENCY_CODES: CurrencyCode[] = Object.keys(
  CURRENCY_META
) as CurrencyCode[];

export function createDefaultExchangeRates(): Record<CurrencyCode, number> {
  const rates = {} as Record<CurrencyCode, number>;
  for (const code of CURRENCY_CODES) {
    rates[code] = CURRENCY_META[code].defaultPerUsd;
  }
  return rates;
}

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  lodging: 'Lodging',
  meals: 'Meals',
  transit: 'Transit',
  other: 'Other',
};

export const CATEGORY_ORDER: ExpenseCategory[] = ['lodging', 'meals', 'transit', 'other'];

export const TRAVELER_PALETTE = [
  '#1D4ED8',
  '#0F766E',
  '#B45309',
  '#6D28D9',
  '#BE123C',
  '#0369A1',
  '#4D7C0F',
  '#334155',
];

export function getCurrencyFactor(currency: CurrencyCode): number {
  return 10 ** CURRENCY_META[currency].decimals;
}

/**
 * Computes the direct multiplier from `fromCurrency` to `toCurrency` in major units:
 * 1 major unit of `fromCurrency` = result major units of `toCurrency`.
 */
export function getCrossRate(
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  exchangeRates: Record<CurrencyCode, number>
): number {
  if (fromCurrency === toCurrency) return 1;
  const fromPerUsd =
    exchangeRates[fromCurrency] > 0
      ? exchangeRates[fromCurrency]
      : CURRENCY_META[fromCurrency].defaultPerUsd;
  const toPerUsd =
    exchangeRates[toCurrency] > 0
      ? exchangeRates[toCurrency]
      : CURRENCY_META[toCurrency].defaultPerUsd;
  return toPerUsd / fromPerUsd;
}

/**
 * Converts an integer minor-unit amount in `fromCurrency` into an integer minor-unit
 * amount in `toCurrency`, rounding strictly to the smallest unit of `toCurrency`.
 */
export function convertMinorUnits(
  amountMinor: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  exchangeRates: Record<CurrencyCode, number>,
  customRateToBase?: number
): number {
  if (amountMinor === 0) return 0;
  if (fromCurrency === toCurrency) return Math.round(amountMinor);

  const rate =
    customRateToBase && customRateToBase > 0
      ? customRateToBase
      : getCrossRate(fromCurrency, toCurrency, exchangeRates);

  const fromFactor = getCurrencyFactor(fromCurrency);
  const toFactor = getCurrencyFactor(toCurrency);
  const majorFrom = amountMinor / fromFactor;
  const majorTo = majorFrom * rate;
  return Math.round(majorTo * toFactor);
}

/**
 * Formats integer minor units of `currency` into a clean display string.
 * Respects currency decimal precision (0 for JPY, 2 for USD/EUR/GBP/etc.).
 */
export function formatMoney(
  minorUnits: number,
  currency: CurrencyCode,
  options?: { signed?: boolean }
): string {
  const meta = CURRENCY_META[currency];
  const isNegative = minorUnits < 0;
  const absMinor = Math.abs(minorUnits);
  const factor = getCurrencyFactor(currency);
  const amount = absMinor / factor;

  const formattedNumber = amount.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });

  let prefix = '';
  if (isNegative) {
    prefix = '-';
  } else if (options?.signed && minorUnits > 0) {
    prefix = '+';
  }

  return `${prefix}${meta.symbol}${formattedNumber}`;
}

/**
 * Parses a positive user input string into integer smallest units for `currency`.
 * Enforces currency decimal limits (0 decimals for JPY, up to 2 for USD/EUR/etc.).
 */
export function parseAmountToMinor(
  raw: string,
  currency: CurrencyCode
): number | null {
  const cleaned = raw.trim().replace(/[$,€£¥₹,\s]|CA\$|MX\$|A\$|CHF/gi, '');
  if (!cleaned) return null;
  const decimals = CURRENCY_META[currency].decimals;
  const pattern =
    decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{0,${decimals}})?$`);
  if (!pattern.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const minor = Math.round(parsed * getCurrencyFactor(currency));
  return minor > 0 ? minor : null;
}

/**
 * Parses a non-negative user input string into integer smallest units for `currency`.
 */
export function parseNonNegativeToMinor(
  raw: string,
  currency: CurrencyCode
): number | null {
  const cleaned = raw.trim().replace(/[$,€£¥₹,\s]|CA\$|MX\$|A\$|CHF/gi, '');
  if (cleaned === '') return 0;
  const decimals = CURRENCY_META[currency].decimals;
  const pattern =
    decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{0,${decimals}})?$`);
  if (!pattern.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * getCurrencyFactor(currency));
}

export function formatMinorForInput(
  minorUnits: number,
  currency: CurrencyCode
): string {
  const decimals = CURRENCY_META[currency].decimals;
  const factor = getCurrencyFactor(currency);
  return (minorUnits / factor).toFixed(decimals);
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}
