import { describe, expect, it } from 'vitest';
import {
  computeFutureProjection,
  computeMonthlySummary,
  dailyAllowance,
  estimateVariableSpending,
  getOverdueMandatory,
} from '@/lib/financeMath';
import { dueDateISO, dueDayInMonth } from '@/lib/format';
import { estimatePortfolioYield, lciLcaIrRate } from '@/lib/investmentResearch';
import { matchPlannedMovement } from '@/lib/plannedMovement';
import { parseBackup } from '@/lib/backup';
import type { FinanceState, InvestmentItem, RecurringBill, Transaction } from '@/types/finance';

let n = 0;
const tx = (o: Partial<Transaction>): Transaction => {
  const date = o.date ?? '2026-12-10';
  return {
    id: `t${(n += 1)}`,
    title: 'Item',
    amount: 100,
    kind: 'expense',
    category: 'outros',
    date,
    monthKey: date.slice(0, 7),
    frequency: 'daily',
    isMandatory: false,
    isPaid: true,
    ...o,
  };
};
const bill = (o: Partial<RecurringBill>): RecurringBill => ({
  id: 'b1',
  title: 'Aluguel',
  amount: 800,
  kind: 'expense',
  category: 'moradia',
  dayOfMonth: 31,
  isMandatory: true,
  active: true,
  ...o,
});
const state = (o: Partial<FinanceState> = {}): FinanceState => ({
  accountName: 'C',
  initialBalance: 1000,
  balanceMonth: '2026-10',
  monthlyBudgetAlertPercent: 75,
  transactions: [],
  recurringBills: [],
  investments: [],
  bankSync: { bankName: 'C6', mode: 'manual' },
  updatedAt: '',
  ...o,
});

it('vencimento usa o último dia do mês, não o dia 28', () => {
  expect(dueDayInMonth(31, '2026-12')).toBe(31);
  expect(dueDateISO(31, '2027-04')).toBe('2027-04-30');
  expect(dueDateISO(30, '2027-02')).toBe('2027-02-28');
  expect(dueDateISO(30, '2028-02')).toBe('2028-02-29');
});

describe('resumo do mês', () => {
  it('desconta obrigatórias pendentes, soma entradas previstas e o saldo anterior', () => {
    const s = state({
      transactions: [
        tx({ date: '2026-11-10', amount: 200 }),
        tx({ kind: 'income', category: 'salario', amount: 3000, isPaid: false }),
      ],
      recurringBills: [bill({ startMonth: '2026-12' })],
    });
    const m = computeMonthlySummary(s, '2026-12', true);
    expect(m.currentCashBalance).toBe(800);
    expect(m.availableAfterMandatory).toBe(3000);
  });
  it('aporte sai da conta sem virar gasto', () => {
    const m = computeMonthlySummary(
      state({ balanceMonth: '2026-12', transactions: [tx({ category: 'investimento', amount: 300 })] }),
      '2026-12'
    );
    expect(m.currentCashBalance).toBe(700);
    expect(m.variableTotal).toBe(0);
  });
  it('conta fixa não paga em mês anterior aparece como atrasada', () => {
    const s = state({ recurringBills: [bill({ startMonth: '2026-11' })] });
    expect(getOverdueMandatory(s, '2026-12')).toHaveLength(1);
  });
});

describe('projeção', () => {
  it('gasto em mês futuro reduz a sobra, pago ou pendente', () => {
    for (const isPaid of [true, false]) {
      const s = state({
        balanceMonth: '2026-12',
        transactions: [tx({ date: '2027-01-10', amount: 300, isMandatory: true, isPaid })],
      });
      expect(computeFutureProjection(s, '2027-01', '2026-12')?.projectedEndOfMonth).toBe(700);
      expect(computeFutureProjection(s, '2027-02', '2026-12')?.openingBalance).toBe(700);
    }
  });
  it('desconta a média de gastos livres sem contar duas vezes o que já está lançado', () => {
    const s = state({
      balanceMonth: '2026-12',
      transactions: [
        tx({ amount: 200 }),
        tx({ date: '2027-01-10', amount: 50, isPaid: false }),
      ],
    });
    // Dez: 1000 - 200 - (300-200) = 700. Jan: 700 - 50 - (300-50) = 400
    const p = computeFutureProjection(s, '2027-01', '2026-12', 300);
    expect(p).toMatchObject({ openingBalance: 700, projectedEndOfMonth: 400, estimatedVariable: 250 });
  });
});

describe('média de gastos livres', () => {
  it('usa meses fechados e ignora obrigatórias e aportes', () => {
    const s = state({
      transactions: [
        tx({ date: '2026-10-05', amount: 100 }),
        tx({ date: '2026-11-05', amount: 300 }),
        tx({ date: '2026-11-06', amount: 999, isMandatory: true }),
        tx({ date: '2026-11-07', amount: 999, category: 'investimento' }),
      ],
    });
    expect(estimateVariableSpending(s, '2026-12-10')).toEqual({ monthly: 200, source: 'history', months: 2 });
  });
  it('sem mês fechado usa o ritmo do mês, mas só a partir do dia 7', () => {
    const s = state({ balanceMonth: '2026-12', transactions: [tx({ date: '2026-12-02', amount: 100 })] });
    expect(estimateVariableSpending(s, '2026-12-05').monthly).toBe(0);
    expect(estimateVariableSpending(s, '2026-12-10')).toMatchObject({ monthly: 310, source: 'current_month' });
  });
});

it('gasto por dia divide pelos dias que faltam, contando hoje', () => {
  const m = computeMonthlySummary(state({ balanceMonth: '2026-12' }), '2026-12', true);
  expect(dailyAllowance(m, '2026-12-28')).toEqual({ perDay: 250, daysLeft: 4 });
  expect(dailyAllowance(m, '2026-12-31')).toEqual({ perDay: 1000, daysLeft: 1 });
  expect(dailyAllowance(m, '2027-01-01')).toBeNull();
});

describe('aporte planejado', () => {
  const planned = tx({ title: 'Aporte Tesouro Selic', category: 'investimento', amount: 500, isPaid: false });
  it('não consome o planejado de outro investimento', () => {
    expect(matchPlannedMovement([planned], -20, 'TV nova', '2026-12')).toBeNull();
  });
  it('casa pelo nome; valor menor deixa o restante planejado', () => {
    expect(matchPlannedMovement([planned], -500, 'Tesouro Selic', '2026-12')?.type).toBe('convert');
    expect(matchPlannedMovement([planned], -200, 'Tesouro Selic', '2026-12')).toMatchObject({
      type: 'partial',
      remaining: 300,
    });
  });
  it('casa pelo valor exato quando é o único, e nunca aporte com resgate', () => {
    expect(matchPlannedMovement([planned], -500, 'CDB', '2026-12')?.type).toBe('convert');
    expect(matchPlannedMovement([planned, { ...planned, id: 'z' }], -500, 'CDB', '2026-12')).toBeNull();
    expect(matchPlannedMovement([planned], 500, 'Tesouro Selic', '2026-12')).toBeNull();
  });
});

it('LCI: isenta até 2026, 5% a partir de 2027', () => {
  expect(lciLcaIrRate('2026-12-31')).toBe(0);
  expect(lciLcaIrRate('2027-01-01')).toBe(0.05);
  const lci: InvestmentItem = {
    id: 'i',
    name: 'LCI',
    institution: 'B',
    type: 'lci_lca',
    amountInvested: 1000,
    currentValue: 1000,
    rateLabel: '90% CDI',
    cdiPercentage: 90,
    isTaxFree: false,
    liquidity: 'curto_6m',
    startDate: '2026-01-02',
  };
  const rates = { selic: 13.75, cdi: 13.65, ipca12m: 4.5, updatedAt: '', source: 'fallback' as const };
  expect(estimatePortfolioYield(lci, rates)).toEqual(
    estimatePortfolioYield({ ...lci, isTaxFree: true }, rates)
  );
});

describe('cópia de segurança', () => {
  let id = 0;
  const newId = () => `novo${(id += 1)}`;
  const inv = {
    id: 'i1', name: 'TV', institution: 'C6', type: 'outro', amountInvested: 1, currentValue: 1,
    rateLabel: '100% CDI', isTaxFree: false, liquidity: 'imediata_d0', startDate: '2026-12-01',
  };
  it('refaz as ligações com ids novos', () => {
    const r = parseBackup(
      state({
        recurringBills: [bill({})],
        investments: [inv as InvestmentItem],
        transactions: [
          tx({ recurringRuleId: 'b1' }),
          tx({ recurringRuleId: 'b1' }),
          tx({ notes: 'cofrinho:i1' }),
        ],
      }),
      newId
    );
    expect(r.transactions[0].recurringRuleId).toBe(r.recurringBills[0].id);
    expect(r.transactions[1].recurringRuleId).toBeNull();
    expect(r.transactions[2].notes).toBe(`cofrinho:${r.investments[0].id}`);
  });
  it('recusa arquivo estranho ou com valor inválido', () => {
    expect(() => parseBackup({ a: 1 }, newId)).toThrow('não é uma cópia');
    expect(() => parseBackup(state({ transactions: [tx({ amount: NaN })] }), newId)).toThrow('Valor inválido');
  });
});
