/**
 * Currency formatting utilities for the FinServ platform.
 * Handles display formatting for all supported currencies.
 */

export function formatCurrency(amount: number, currency: string): string {
  // Format amount for display purposes
  return new Intl.NumberFormat('en-US', {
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
