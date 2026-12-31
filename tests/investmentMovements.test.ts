import { expect, it } from 'vitest';
import { buildInvestmentPatch, parseCdiInput } from '@/lib/investmentMovements';
import type { InvestmentItem } from '@/types/finance';

const inv: InvestmentItem = {
  id: 'i',
  name: 'CDB',
  institution: 'C6',
  type: 'cdb_liquidez',
  amountInvested: 1000,
  currentValue: 1100,
  rateLabel: '100% CDI',
  cdiPercentage: 100,
  isTaxFree: false,
  liquidity: 'imediata_d0',
  startDate: '2026-06-01',
  appliedAt: '2026-06-01',
};

it('aporte soma ao aplicado e ao saldo, e puxa a data média das aplicações', () => {
  const p = buildInvestmentPatch(inv, 'deposit', 1100, 1100, '2026-12-31');
  expect(p.amountInvested).toBe(2100);
  expect(p.currentValue).toBe(2200);
  expect(p.startDate).toBe('2026-12-31');
  expect(p.appliedAt! > '2026-06-01' && p.appliedAt! < '2026-12-31').toBe(true);
});

it('resgate parcial reduz o aplicado na mesma proporção', () => {
  const p = buildInvestmentPatch(inv, 'withdraw', 550, 1100, '2026-12-31');
  expect(p.amountInvested).toBe(500);
  expect(p.currentValue).toBe(550);
});

it('conferir saldo só troca o valor e a data base', () => {
  expect(buildInvestmentPatch(inv, 'balance', 1234.56, 1100, '2026-12-31')).toEqual({
    currentValue: 1234.56,
    startDate: '2026-12-31',
  });
});

it('lê a taxa digitada', () => {
  expect(parseCdiInput('102,5', false)).toEqual({ cdi: 102.5, rateLabel: '102,5% CDI' });
  expect(parseCdiInput('abc', false)).toEqual({ cdi: 100, rateLabel: '100% CDI' });
  expect(parseCdiInput('100', true)).toEqual({ cdi: null, rateLabel: 'Poupança' });
});
