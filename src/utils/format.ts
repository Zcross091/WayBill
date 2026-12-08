import type { CurrencyCode, ExpenseCategory } from '../types/trip';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; label: string; decimals: number }
> = {
  USD: { symbol: '$', label: 'USD ($)', decimals: 2 },
  EUR: { symbol: '€', label: 'EUR (€)', decimals: 2 },
  GBP: { symbol: '£', label: 'GBP (£)', decimals: 2 },
  CAD: { symbol: 'CA$', label: 'CAD (CA$)', decimals: 2 },
  JPY: { symbol: '¥', label: 'JPY (¥)', decimals: 0 },
};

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

/**
 * Formats integer cents into a localized currency string.
 * Note: JPY still stores values in cents internally (100 cents = 1 unit)
 * or uses whole units when decimals === 0 for clean uniform storage.
 */
export function formatMoney(
  cents: number,
  currency: CurrencyCode,
  options?: { signed?: boolean }
): string {
  const meta = CURRENCY_META[currency];
  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const amount = absCents / 100;

  const formattedNumber = amount.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });

  let prefix = '';
  if (isNegative) {
    prefix = '-';
  } else if (options?.signed && cents > 0) {
    prefix = '+';
  }

  return `${prefix}${meta.symbol}${formattedNumber}`;
}

/**
 * Parses a decimal user input string (e.g. "124.50" or "42") into integer cents.
 * Returns null if invalid or <= 0.
 */
export function parseAmountToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,€£¥\s]/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const cents = Math.round(parsed * 100);
  return cents > 0 ? cents : null;
}

/**
 * Parses a non-negative decimal user input string (allows 0 for exact shares).
 */
export function parseNonNegativeToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,€£¥\s]/g, '');
  if (cleaned === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

export function formatCentsForInput(cents: number): string {
  return (cents / 100).toFixed(2);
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
