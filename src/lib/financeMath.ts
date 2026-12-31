import { FinanceState, RecurringBill, Transaction } from '../types/finance';
import { daysInMonth, shiftMonth } from './format';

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

export interface VariableSpendingEstimate {
  monthly: number; // quanto costuma ir para gastos livres por mês
  source: 'history' | 'current_month' | 'none' | 'budget';
  months: number; // meses fechados usados na média
}

/** Gasto do dia a dia: saída paga, não obrigatória, que não é aporte/cofrinho. Única definição usada no app. */
export function isFreeSpending(t: Pick<Transaction, 'kind' | 'isPaid' | 'isMandatory' | 'category' | 'notes'>): boolean {
  return (
    t.kind === 'expense' &&
    t.isPaid &&
    !t.isMandatory &&
    t.category !== 'investimento' &&
    !t.notes?.startsWith('cofrinho:')
  );
}

/**
 * Média dos gastos livres nos últimos 3 meses fechados. Sem mês fechado, projeta o ritmo do mês
 * atual, mas só a partir do dia 7 (antes disso uma compra grande distorceria tudo).
 */
export function estimateVariableSpending(
  state: FinanceState,
  todayIso: string
): VariableSpendingEstimate {
  const currentMonthKey = todayIso.slice(0, 7);
  const totals: number[] = [];
  for (let i = 1; i <= 3; i += 1) {
    const m = shiftMonth(currentMonthKey, -i);
    if (state.balanceMonth && m < state.balanceMonth) break;
    const txs = state.transactions.filter((t) => t.monthKey === m && t.isPaid);
    if (txs.length === 0) continue;
    totals.push(txs.filter(isFreeSpending).reduce((s, t) => s + t.amount, 0));
  }
  if (totals.length > 0) {
    const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
    return { monthly: Number(avg.toFixed(2)), source: 'history', months: totals.length };
  }
  const day = Number(todayIso.slice(8, 10));
  if (day < 7) return { monthly: 0, source: 'none', months: 0 };
  const soFar = state.transactions
    .filter((t) => t.monthKey === currentMonthKey && t.date <= todayIso && isFreeSpending(t))
    .reduce((s, t) => s + t.amount, 0);
  if (soFar <= 0) return { monthly: 0, source: 'none', months: 0 };
  return {
    monthly: Number(((soFar / day) * daysInMonth(currentMonthKey)).toFixed(2)),
    source: 'current_month',
    months: 0,
  };
}

/** Quanto dá para gastar por dia, de hoje até o fim do mês, sem faltar para as contas. */
export function dailyAllowance(
  summary: MonthlySummary,
  todayIso: string
): { perDay: number; daysLeft: number } | null {
  if (summary.monthKey !== todayIso.slice(0, 7) || summary.projectedEndOfMonth <= 0) return null;
  const daysLeft = daysInMonth(summary.monthKey) - Number(todayIso.slice(8, 10)) + 1;
  // Arredonda para baixo: melhor sobrar centavos do que faltar
  return { perDay: Math.floor((summary.projectedEndOfMonth / daysLeft) * 100) / 100, daysLeft };
}

export interface FutureMonthProjection {
  estimatedVariable: number; // gastos livres estimados (além dos já lançados) descontados neste mês
  openingBalance: number;
  // Detalhamento para explicar o número ao usuário
  todayBalance: number; // saldo em conta hoje
  currentMonthPendingNet: number; // entradas − contas que ainda faltam no mês atual
  currentMonthMissingVariable: number; // gastos livres previstos até o fim do mês atual
  currentMonthEnd: number; // saldo previsto no fim do mês atual
  monthInflows: number; // entradas e resgates previstos no mês consultado
  monthMandatory: number; // contas obrigatórias do mês consultado
  monthVariable: number; // gastos livres (lançados + estimados) do mês consultado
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
  currentMonthKey: string,
  monthlyVariable = 0
): FutureMonthProjection | null {
  if (targetMonthKey <= currentMonthKey) return null;

  const currentSummary = computeMonthlySummary(state, currentMonthKey, true);
  // Gastos livres que ainda devem acontecer: a média menos o que já está lançado no mês
  const missingVariable = (s: MonthlySummary) => Math.max(0, monthlyVariable - s.variableTotal);
  let carryBalance = currentSummary.projectedEndOfMonth - missingVariable(currentSummary);

  let cursor = shiftMonth(currentMonthKey, 1);
  let steps = 0;
  let lastOpening = carryBalance;
  let lastAvailable = carryBalance;
  let lastEnd = carryBalance;
  let lastEstimated = 0;
  const currentMonthEnd = carryBalance;
  let monthInflows = 0;
  let monthMandatory = 0;
  let monthVariable = 0;

  while (cursor <= targetMonthKey && steps < 36) {
    const mSummary = computeMonthlySummary(state, cursor);
    lastOpening = carryBalance;
    lastAvailable = Number(
      (
        lastOpening +
        // Itens já marcados como pagos num mês futuro também contam: ainda não saíram do saldo de hoje
        mSummary.incomeReceived +
        mSummary.incomePending +
        mSummary.transfersNet +
        mSummary.transfersPendingNet -
        mSummary.mandatoryTotal
      ).toFixed(2)
    );
    lastEstimated = missingVariable(mSummary);
    lastEnd = Number((lastAvailable - mSummary.variableTotal - lastEstimated).toFixed(2));
    monthInflows =
      mSummary.incomeReceived +
      mSummary.incomePending +
      mSummary.transfersNet +
      mSummary.transfersPendingNet;
    monthMandatory = mSummary.mandatoryTotal;
    monthVariable = mSummary.variableTotal + lastEstimated;
    carryBalance = lastEnd;
    if (cursor === targetMonthKey) break;
    cursor = shiftMonth(cursor, 1);
    steps++;
  }

  return {
    estimatedVariable: Number(lastEstimated.toFixed(2)),
    openingBalance: Number(lastOpening.toFixed(2)),
    todayBalance: Number(currentSummary.currentCashBalance.toFixed(2)),
    currentMonthPendingNet: Number(
      (currentSummary.projectedEndOfMonth - currentSummary.currentCashBalance).toFixed(2)
    ),
    currentMonthMissingVariable: Number(missingVariable(currentSummary).toFixed(2)),
    currentMonthEnd: Number(currentMonthEnd.toFixed(2)),
    monthInflows: Number(monthInflows.toFixed(2)),
    monthMandatory: Number(monthMandatory.toFixed(2)),
    monthVariable: Number(monthVariable.toFixed(2)),
    availableAfterMandatory: lastAvailable,
    projectedEndOfMonth: lastEnd,
  };
}
