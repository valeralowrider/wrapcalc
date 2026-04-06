export type CurrencyCode = 'RUB' | 'USD' | 'AMD';

export const CURRENCY_STORAGE_KEY = 'wrapcalc_currency';

export const CURRENCY_RATES: Record<CurrencyCode, number> = {
  RUB: 1,
  USD: 0.011,
  AMD: 4.3,
};

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  RUB: '₽',
  USD: '$',
  AMD: '֏',
};

export function normalizeCurrency(value: unknown): CurrencyCode | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  if (normalized === 'RUB' || normalized === 'USD' || normalized === 'AMD') return normalized;
  return null;
}

export function getGlobalCurrency(): CurrencyCode {
  try {
    const fromStorage = localStorage.getItem(CURRENCY_STORAGE_KEY);
    return normalizeCurrency(fromStorage) ?? 'RUB';
  } catch {
    return 'RUB';
  }
}

export function setGlobalCurrency(currency: CurrencyCode) {
  try {
    localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    // ignore storage issues in demo mode
  }
}

export function formatMoneyFromRub(amountRub: number, currency: CurrencyCode): string {
  const converted = amountRub * CURRENCY_RATES[currency];
  const digits = currency === 'RUB' ? 0 : 2;
  return `${converted.toLocaleString('ru-RU', { maximumFractionDigits: digits })} ${CURRENCY_SYMBOL[currency]}`;
}
