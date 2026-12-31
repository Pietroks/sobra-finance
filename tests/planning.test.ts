import { expect, it } from 'vitest';
import { computePlanBaseline, liquidReserveValue } from '@/lib/planning';
import type { FinanceState, InvestmentItem, MarketRates } from '@/types/finance';

const state = (o: Partial<FinanceState> = {}): FinanceState => ({
  accountName: 'C',
  initialBalance: 0,
  balanceMonth: '2026-12',
  transactions: [],
  recurringBills: [
    { id: 's', title: 'Salário', amount: 2000, kind: 'income', category: 'salario', dayOfMonth: 5, isMandatory: false, active: true },
    { id: 'a', title: 'Aluguel', amount: 800, kind: 'expense', category: 'moradia', dayOfMonth: 10, isMandatory: true, active: true },
  ],
  investments: [],
  updatedAt: '',
  ...o,
});

it('base do plano usa a média dos próximos 6 meses', () => {
  const b = computePlanBaseline(state(), '2026-12', 300);
  expect(b).toEqual({ mandatory: 800, income: 2000, incomeMandatory: 800, surplus: 900 });
});

it('sem renda prevista, a sobra típica é zero', () => {
  const s = state({ recurringBills: state().recurringBills.filter((x) => x.kind === 'expense') });
  expect(computePlanBaseline(s, '2026-12', 300).surplus).toBe(0);
});

it('reserva líquida ignora cofrinho, garantia do cartão e investimento de longo prazo', () => {
  const today = new Date().toISOString().slice(0, 10);
  const inv = (o: Partial<InvestmentItem>): InvestmentItem => ({
    id: Math.random().toString(36),
    name: 'CDB',
    institution: 'C6',
    type: 'cdb_liquidez',
    amountInvested: 100,
    currentValue: 100,
    rateLabel: '100% CDI',
    cdiPercentage: 100,
    isTaxFree: false,
    liquidity: 'imediata_d0',
    startDate: today,
    ...o,
  });
  const rates: MarketRates = { selic: 15, cdi: 14.9, ipca12m: 4.5, updatedAt: '', source: 'fallback' };
  const s = state({
    investments: [
      inv({ name: 'Reserva', currentValue: 1000 }),
      inv({ name: 'Tv nova', type: 'outro', targetAmount: 2000, currentValue: 50 }),
      inv({ name: 'CDB C6 limite garantido', currentValue: 243 }),
      inv({ name: 'Tesouro IPCA', liquidity: 'longo', currentValue: 500 }),
    ],
  });
  expect(liquidReserveValue(s, rates)).toBeCloseTo(1000, 0);
});
