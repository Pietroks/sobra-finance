import { FinanceState, RecurringBill, Transaction } from '../types/finance';
import { shiftMonth } from './format';

export function isBillActiveForMonth(bill: RecurringBill, monthKey: string): boolean {
  if (!bill.active) return false;
  if (bill.startMonth && monthKey < bill.startMonth) return false;
  if (bill.endMonth && monthKey > bill.endMonth) return false;
  return true;
}

export function countMonthsInclusive(startMonth: string, endMonth: string): number {
  const [sy, sm] = startMonth.split('-').map(Number);
  const [ey, em] = endMonth.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return 0;
  return Math.max(0, (ey - sy) * 12 + (em - sm) + 1);
}

export interface MonthlySummary {
  monthKey: string;
  initialBalance: number;
  incomeReceived: number;
  incomePending: number;
  mandatoryPaid: number;
  mandatoryPending: number;
  mandatoryTotal: number;
  variablePaid: number;
  variablePending: number;
  variableTotal: number;
  transfersNet: number; // resgates − aportes já feitos no mês (movimenta a conta, não é gasto/renda)
  transfersPendingNet: number; // resgates − aportes planejados (ainda não feitos) no mês
  overdueTotal: number; // obrigatórias atrasadas de meses anteriores (só no mês atual)
  totalExpensesMonth: number;
  currentCashBalance: number; // Saldo atual estimado em conta
  availableAfterMandatory: number; // Livre após pagar tudo que é obrigatório
  projectedEndOfMonth: number; // Livre após pagar obrigatórias + variáveis pendentes
  suggestedMonthlyInvestment: number;
  commitmentRatio: number; // % da renda comprometida com obrigatórias
}

export function getMonthTransactions(state: FinanceState, monthKey: string): Transaction[] {
  return state.transactions
    .filter((t) => t.monthKey === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Saldo da conta no início de `monthKey`: o saldo base (válido no início de balanceMonth) mais
 * tudo que já foi efetivamente pago/recebido de balanceMonth até o mês anterior.
 */
export function getOpeningBalance(state: FinanceState, monthKey: string): number {
  const anchor = state.balanceMonth;
  if (!anchor || monthKey <= anchor) return state.initialBalance;
  let net = 0;
  for (const tx of state.transactions) {
    if (!tx.isPaid || tx.monthKey < anchor || tx.monthKey >= monthKey) continue;
    net += tx.kind === 'income' ? tx.amount : -tx.amount;
  }
  return Number((state.initialBalance + net).toFixed(2));
}

export type OverdueItem =
  | { kind: 'tx'; tx: Transaction }
  | { kind: 'bill'; bill: RecurringBill; monthKey: string };

/**
 * Obrigatórias de meses anteriores (desde balanceMonth, no máximo 12 meses atrás) que ainda
 * não foram pagas. Sem isso, uma conta esquecida "sumiria" na virada do mês.
 */
export function getOverdueMandatory(state: FinanceState, currentMonthKey: string): OverdueItem[] {
  const anchor = state.balanceMonth;
  if (!anchor || anchor >= currentMonthKey) return [];
  const items: OverdueItem[] = [];
  let m = shiftMonth(currentMonthKey, -1);
  let steps = 0;
  while (m >= anchor && steps < 12) {
    const monthTxs = state.transactions.filter((t) => t.monthKey === m);
    for (const t of monthTxs) {
      if (t.kind === 'expense' && t.isMandatory && !t.isPaid && t.category !== 'investimento') {
        items.push({ kind: 'tx', tx: t });
      }
    }
    const materialized = new Set(monthTxs.map((t) => t.recurringRuleId).filter(Boolean));
    for (const b of state.recurringBills) {
      if (b.kind === 'expense' && b.isMandatory && isBillActiveForMonth(b, m) && !materialized.has(b.id)) {
        items.push({ kind: 'bill', bill: b, monthKey: m });
      }
    }
    m = shiftMonth(m, -1);
    steps += 1;
  }
  return items;
}

export function overdueItemAmount(item: OverdueItem): number {
  return item.kind === 'tx' ? item.tx.amount : item.bill.amount;
}

export function computeMonthlySummary(
  state: FinanceState,
  monthKey: string,
  includeOverdue = false
): MonthlySummary {
  const monthTxs = getMonthTransactions(state, monthKey);

  let incomeReceived = 0;
  let incomePending = 0;
  let mandatoryPaid = 0;
  let mandatoryPending = 0;
  let variablePaid = 0;
  let variablePending = 0;
  let transfersNet = 0;
  let transfersPendingNet = 0;

  for (const tx of monthTxs) {
    if (tx.category === 'investimento') {
      // Transferência conta ↔ investimento: mexe no saldo, mas não é renda nem gasto
      const signed = tx.kind === 'income' ? tx.amount : -tx.amount;
      if (tx.isPaid) transfersNet += signed;
      else transfersPendingNet += signed;
      continue;
    }
    if (tx.kind === 'income') {
      if (tx.isPaid) incomeReceived += tx.amount;
      else incomePending += tx.amount;
    } else {
      if (tx.isMandatory) {
        if (tx.isPaid) mandatoryPaid += tx.amount;
        else mandatoryPending += tx.amount;
      } else {
        if (tx.isPaid) variablePaid += tx.amount;
        else variablePending += tx.amount;
      }
    }
  }

  // Also include active recurring bills that haven't been generated for this month yet
  const existingRuleIds = new Set(
    monthTxs.map((t) => t.recurringRuleId).filter((id): id is string => Boolean(id))
  );

  for (const bill of state.recurringBills) {
    if (!isBillActiveForMonth(bill, monthKey) || existingRuleIds.has(bill.id)) continue;
    if (bill.kind === 'income') {
      incomePending += bill.amount;
    } else if (bill.isMandatory) {
      mandatoryPending += bill.amount;
    } else {
      variablePending += bill.amount;
    }
  }

  // No mês atual, contas atrasadas de meses anteriores também "faltam pagar"
  const overdueTotal = includeOverdue
    ? Number(
        getOverdueMandatory(state, monthKey)
          .reduce((s, i) => s + overdueItemAmount(i), 0)
          .toFixed(2)
      )
    : 0;
  mandatoryPending += overdueTotal;

  const mandatoryTotal = mandatoryPaid + mandatoryPending;
  const variableTotal = variablePaid + variablePending;
  const totalExpensesMonth = mandatoryTotal + variableTotal;

  // Saldo de abertura do mês = saldo base + tudo que já foi pago/recebido nos meses anteriores
  const openingBalance = getOpeningBalance(state, monthKey);

  // Saldo atual em conta = saldo de abertura + entradas recebidas - gastos já pagos no mês
  const currentCashBalance =
    openingBalance + incomeReceived - mandatoryPaid - variablePaid + transfersNet;

  // Quanto sobra disponível depois de pagar tudo que é obrigatório (e considerando entradas previstas)
  const availableAfterMandatory =
    currentCashBalance + incomePending + transfersPendingNet - mandatoryPending;

  // Projeção final considerando também gastos variáveis pendentes
  const projectedEndOfMonth = availableAfterMandatory - variablePending;

  // Sugestão saudável de aporte: 30% do que sobra positivo
  const suggestedMonthlyInvestment =
    projectedEndOfMonth > 100 ? Math.round(projectedEndOfMonth * 0.3) : 0;

  const totalInflow = openingBalance + incomeReceived + incomePending;
  const commitmentRatio =
    totalInflow > 0 ? Math.min(100, (mandatoryTotal / totalInflow) * 100) : 0;

  return {
    monthKey,
    initialBalance: openingBalance,
    incomeReceived,
    incomePending,
    mandatoryPaid,
    mandatoryPending,
    mandatoryTotal,
    variablePaid,
    variablePending,
    variableTotal,
    transfersNet,
    transfersPendingNet,
    overdueTotal,
    totalExpensesMonth,
    currentCashBalance,
    availableAfterMandatory,
    projectedEndOfMonth,
    suggestedMonthlyInvestment,
    commitmentRatio,
  };
}

export interface FutureMonthProjection {
  openingBalance: number;
  availableAfterMandatory: number;
  projectedEndOfMonth: number;
}

/**
 * Projeta o saldo acumulado mês a mês a partir do mês atual até `targetMonthKey` (> currentMonthKey).
 * Assim, o saldo livre de dezembro é levado para janeiro, o de janeiro para fevereiro, etc.
 */
export function computeFutureProjection(
  state: FinanceState,
  targetMonthKey: string,
  currentMonthKey: string
): FutureMonthProjection | null {
  if (targetMonthKey <= currentMonthKey) return null;

  const currentSummary = computeMonthlySummary(state, currentMonthKey, true);
  let carryBalance = currentSummary.projectedEndOfMonth;

  let cursor = shiftMonth(currentMonthKey, 1);
  let steps = 0;
  let lastOpening = carryBalance;
  let lastAvailable = carryBalance;
  let lastEnd = carryBalance;

  while (cursor <= targetMonthKey && steps < 36) {
    const mSummary = computeMonthlySummary(state, cursor);
    lastOpening = carryBalance;
    lastAvailable = Number(
      (
        lastOpening +
        mSummary.incomePending +
        mSummary.transfersPendingNet -
        mSummary.mandatoryPending
      ).toFixed(2)
    );
    lastEnd = Number((lastAvailable - mSummary.variablePending).toFixed(2));
    carryBalance = lastEnd;
    if (cursor === targetMonthKey) break;
    cursor = shiftMonth(cursor, 1);
    steps++;
  }

  return {
    openingBalance: Number(lastOpening.toFixed(2)),
    availableAfterMandatory: lastAvailable,
    projectedEndOfMonth: lastEnd,
  };
}
