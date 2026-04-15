/**
 * Currency formatting utilities for the FinServ platform.
 * Handles display formatting for all supported currencies.
 */

/**
 * Default locale for each supported currency code.
 * Used when no explicit locale is provided to formatCurrency.
 */
const CURRENCY_LOCALE_MAP: Record<string, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  JPY: 'ja-JP',
  CAD: 'en-CA',
  AUD: 'en-AU',
};

export function formatCurrency(amount: number, currency: string, locale?: string): string {
  const resolvedLocale = locale ?? CURRENCY_LOCALE_MAP[currency] ?? 'en-US';
  return new Intl.NumberFormat(resolvedLocale, {
    style: 'currency',
    currency: currency,
  }).format(amount);
}

export function parseCurrencyInput(input: string): number {
  // Remove currency symbols and formatting
  const cleaned = input.replace(/[^0-9.-]/g, '');
  return parseFloat(cleaned);
}

export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'] as const;
export type SupportedCurrency = typeof SUPPORTED_CURRENCIES[number];

export function isSupportedCurrency(currency: string): currency is SupportedCurrency {
  return SUPPORTED_CURRENCIES.includes(currency as SupportedCurrency);
}

export function getMinorUnitMultiplier(currency: string): number {
  // JPY has no minor units
  if (currency === 'JPY') return 1;
  return 100;
}
