import { DEFAULT_LOCALE, type SupportedLocale } from './locale-registry';

const INDIAN_NUMBER_LOCALE = 'en-IN-u-nu-latn';

function dateLocaleWithLatinDigits(locale: SupportedLocale = DEFAULT_LOCALE): string {
  return `${locale}-u-nu-latn`;
}

export function formatCurrencyINR(value: number, _locale: SupportedLocale | string = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(INDIAN_NUMBER_LOCALE, {
    style: 'currency',
    currency: 'INR',
    currencyDisplay: 'symbol',
    maximumFractionDigits: 2
  }).format(value);
}

export function formatNumber(
  value: number,
  _locale: SupportedLocale = DEFAULT_LOCALE,
  maximumFractionDigits = 2
): string {
  return new Intl.NumberFormat(INDIAN_NUMBER_LOCALE, { maximumFractionDigits }).format(value);
}

export function formatQuantity(value: number, unit: string, locale: SupportedLocale = DEFAULT_LOCALE): string {
  return `${formatNumber(value, locale, 3)} ${unit}`.trim();
}

export function formatDate(
  value: Date | string | number | null | undefined,
  locale: SupportedLocale = DEFAULT_LOCALE
): string {
  if (value === null || value === undefined || value === '') return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat(dateLocaleWithLatinDigits(locale), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    calendar: 'gregory'
  }).format(d);
}

export function formatDateTime(
  value: Date | string | number | null | undefined,
  locale: SupportedLocale = DEFAULT_LOCALE
): string {
  if (value === null || value === undefined || value === '') return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat(dateLocaleWithLatinDigits(locale), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    calendar: 'gregory'
  }).format(d);
}
