export const COUNTRY_RATE_CURRENCY: Record<string, string> = {
  LK: 'LKR',
  JP: 'JPY',
  DE: 'EUR',
  AU: 'AUD',
  UK: 'GBP',
  CA: 'CAD',
  KR: 'KRW',
  US: 'USD',
};

export const PAYOUT_CURRENCY_LABELS: Record<string, string> = {
  LKR: 'LKR (Sri Lankan Rupee)',
  JPY: 'JPY (Japanese Yen)',
  EUR: 'EUR (Euro)',
  AUD: 'AUD (Australian Dollar)',
  GBP: 'GBP (British Pound)',
  CAD: 'CAD (Canadian Dollar)',
  KRW: 'KRW (South Korean Won)',
  USD: 'USD (US Dollar)',
};

export function countryRateCurrency(countryCode: string, fallback = ''): string {
  return COUNTRY_RATE_CURRENCY[countryCode.trim().toUpperCase()] ?? fallback;
}

export function payoutCurrenciesForCountries(countryCodes: string[]): string[] {
  const currencies: string[] = [];
  for (const code of countryCodes) {
    const currency = countryRateCurrency(code);
    if (currency && currency !== 'USD' && !currencies.includes(currency)) {
      currencies.push(currency);
    }
  }
  currencies.push('USD');
  return currencies;
}
