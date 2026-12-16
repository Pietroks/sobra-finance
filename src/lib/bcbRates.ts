import { MarketRates } from '../types/finance';

const FALLBACK_RATES: MarketRates = {
  selic: 13.75,
  cdi: 13.65,
  ipca12m: 4.5,
  updatedAt: new Date().toISOString(),
  source: 'fallback',
};

export async function fetchMarketRates(): Promise<MarketRates> {
  try {
    const res = await fetch('/api/rates', { cache: 'no-store' });
    if (!res.ok) return FALLBACK_RATES;
    return (await res.json()) as MarketRates;
  } catch {
    return FALLBACK_RATES;
  }
}
