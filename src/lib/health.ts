import { FinanceState, InvestmentItem, Transaction } from '../types/finance';
import { shiftMonth } from './format';

// ---------- Reserva líquida (mesma regra do Plano) ----------
export function isGoalInvestment(i: InvestmentItem): boolean {
  return (i.targetAmount ?? 0) > 0 || (i.monthlyGoal ?? 0) > 0;
}

export function isCardCollateral(i: InvestmentItem): boolean {
  return /limite\s+garantido/i.test(i.name);
}

export function isAnnualBox(i: InvestmentItem): boolean {
  return (i.notes ?? '').startsWith('anual');
}

/** Investimento principal da reserva: o maior em liquidez diária que não é cofrinho nem garantia de cartão. */
export function mainReserveInvestment(investments: InvestmentItem[]): InvestmentItem | null {
  const candidates = investments
    .filter(
      (i) =>
        !isGoalInvestment(i) &&
        !isCardCollateral(i) &&
        (i.liquidity === 'imediata_d0' || i.liquidity === 'd1')
    )
    .sort((a, b) => b.currentValue - a.currentValue);
  return candidates[0] ?? null;
}

// ---------- Índice de saúde financeira ----------
export type HealthFactorKey = 'reserve' | 'commitment' | 'debts' | 'savings';

export interface HealthFactor {
  key: HealthFactorKey;
  label: string;
  points: number;
  max: number;
  detail: string;
  tip: string;
}

export interface FinancialHealth {
  score: number;
  label: 'Atenção' | 'Em construção' | 'Boa' | 'Excelente';
  factors: HealthFactor[];
  weakest: HealthFactor;
  income: number;
  mandatory: number;
  variable: number;
  surplus: number;
  reserveMonths: number;
  commitmentPct: number;
  debtTotal: number;
}

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/**
 * Placar de 0 a 100:
 * - Reserva (35): meses de contas obrigatórias cobertos pela reserva líquida (6 meses = nota cheia)
 * - Comprometimento (25): fatia da renda que vai para contas fixas (≤ 50% = nota cheia, ≥ 90% = zero)
 * - Dívidas (20): parcelas a vencer e contas atrasadas, comparadas à renda mensal
 * - Sobra (20): quanto da renda sobra depois das fixas e dos gastos livres (≥ 20% = nota cheia)
 */
export function computeFinancialHealth(params: {
  liquidReserve: number;
  reserveBaseMandatory: number; // média das obrigatórias (base da meta de 6 meses do Plano)
  typicalMandatory: number; // obrigatórias nos meses com renda (base das fatias da renda)
  typicalVariable: number; // média dos gastos livres
  typicalIncome: number;
  typicalSurplus: number;
  debtTotal: number;
}): FinancialHealth {
  const income = Math.max(params.typicalIncome, 0);
  const mandatory = Math.max(params.typicalMandatory, 0);
  const surplus = params.typicalSurplus;

  const reserveBase = Math.max(params.reserveBaseMandatory, 0) || mandatory;
  const reserveMonths =
    reserveBase > 0 ? params.liquidReserve / reserveBase : params.liquidReserve > 0 ? 6 : 0;
  const reservePts = Math.round(Math.min(reserveMonths / 6, 1) * 35);

  const commitment = income > 0 ? mandatory / income : 1;
  const commitmentPts = Math.round(
    commitment <= 0.5 ? 25 : commitment >= 0.9 ? 0 : 25 * (1 - (commitment - 0.5) / 0.4)
  );

  const debtRatio = income > 0 ? params.debtTotal / income : params.debtTotal > 0 ? 1 : 0;
  const debtPts = Math.round(params.debtTotal <= 0 ? 20 : Math.max(0, 20 * (1 - debtRatio / 2)));

  const savingsRate = income > 0 ? surplus / income : 0;
  const savingsPts = Math.round(Math.max(0, Math.min(savingsRate / 0.2, 1)) * 20);

  const factors: HealthFactor[] = [
    {
      key: 'reserve',
      label: 'Reserva de emergência',
      points: reservePts,
      max: 35,
      detail: `${reserveMonths.toFixed(1).replace('.', ',')} ${reserveMonths >= 1 && reserveMonths < 2 ? 'mês' : 'meses'} de contas`,
      tip:
        reserveMonths >= 6
          ? 'Reserva completa. Mantenha e só use para emergência.'
          : `Junte mais ${brl(Math.max(0, reserveBase * 6 - params.liquidReserve))} para chegar a 6 meses de contas.`,
    },
    {
      key: 'commitment',
      label: 'Renda comprometida com fixas',
      points: commitmentPts,
      max: 25,
      detail: `${Math.round(commitment * 100)}% da renda`,
      tip:
        commitment <= 0.5
          ? 'Fixas dentro do saudável (até 50% da renda).'
          : `Fixas comem ${Math.round(commitment * 100)}% da renda. Cortar ${brl(Math.max(0, mandatory - income * 0.5))}/mês leva a 50%, ou aumente a renda.`,
    },
    {
      key: 'debts',
      label: 'Dívidas e atrasos',
      points: debtPts,
      max: 20,
      detail: params.debtTotal > 0 ? `${brl(params.debtTotal)} a pagar` : 'Nenhuma',
      tip:
        params.debtTotal > 0
          ? `Restam ${brl(params.debtTotal)} em parcelas/atrasos. Quitar antes costuma dar desconto nos juros.`
          : 'Sem parcelas nem atrasos. Evite parcelar o que não for essencial.',
    },
    {
      key: 'savings',
      label: 'Sobra depois das fixas e do dia a dia',
      points: savingsPts,
      max: 20,
      detail: `${Math.round(savingsRate * 100)}% da renda`,
      tip:
        savingsRate >= 0.2
          ? 'Ótima margem. Guarde primeiro, no dia do salário.'
          : `Sobra ${Math.round(savingsRate * 100)}% da renda. Meta: 20% (${brl(income * 0.2)}/mês).`,
    },
  ];

  const score = factors.reduce((s, f) => s + f.points, 0);
  const label: FinancialHealth['label'] =
    score >= 85 ? 'Excelente' : score >= 70 ? 'Boa' : score >= 40 ? 'Em construção' : 'Atenção';
  const weakest = [...factors].sort((a, b) => a.points / a.max - b.points / b.max)[0];

  return {
    score,
    label,
    factors,
    weakest,
    income,
    mandatory,
    variable: Math.max(params.typicalVariable, 0),
    surplus,
    reserveMonths,
    commitmentPct: Math.round(commitment * 100),
    debtTotal: params.debtTotal,
  };
}

/** Parcelas obrigatórias ainda não pagas daqui para frente (empréstimos, compras parceladas). */
export function futureInstallmentDebt(state: FinanceState, fromMonthKey: string): number {
  return Number(
    state.transactions
      .filter(
        (t) =>
          t.kind === 'expense' &&
          !t.isPaid &&
          t.frequency === 'installment' &&
          t.monthKey >= fromMonthKey
      )
      .reduce((s, t) => s + t.amount, 0)
      .toFixed(2)
  );
}

// ---------- Fechamento do mês ----------
export interface MonthClosing {
  monthKey: string;
  income: number;
  spent: number;
  saved: number;
  topCategory: { category: string; amount: number } | null;
}

export function computeMonthClosing(transactions: Transaction[], monthKey: string): MonthClosing {
  const txs = transactions.filter((t) => t.monthKey === monthKey && t.isPaid);
  let income = 0;
  let spent = 0;
  let saved = 0;
  const byCat = new Map<string, number>();
  for (const t of txs) {
    if (t.category === 'investimento') {
      saved += t.kind === 'expense' ? t.amount : -t.amount;
      continue;
    }
    if (t.notes?.startsWith('cofrinho:')) {
      saved += t.amount;
      continue;
    }
    if (t.kind === 'income') {
      income += t.amount;
    } else {
      spent += t.amount;
      byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
    }
  }
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    monthKey,
    income: Number(income.toFixed(2)),
    spent: Number(spent.toFixed(2)),
    saved: Number(saved.toFixed(2)),
    topCategory: top ? { category: top[0], amount: Number(top[1].toFixed(2)) } : null,
  };
}

export function previousMonthKey(monthKey: string): string {
  return shiftMonth(monthKey, -1);
}

// ---------- Dinheiro extra ----------
/** Entradas avulsas (13º, férias, renda extra) ainda não direcionadas para investimento. */
export function findUnallocatedExtraIncome(
  transactions: Transaction[],
  todayIso: string
): Transaction[] {
  const limitMs = new Date(`${todayIso}T12:00:00Z`).getTime() - 45 * 24 * 60 * 60 * 1000;
  const lastAporteDate = transactions
    .filter((t) => t.category === 'investimento' && t.kind === 'expense' && t.isPaid)
    .map((t) => t.date)
    .sort()
    .pop();
  return transactions.filter((t) => {
    if (t.kind !== 'income' || !t.isPaid || t.amount < 200) return false;
    if (t.category === 'investimento') return false;
    const isExtra =
      t.category === 'renda_extra' || (t.category === 'salario' && t.frequency !== 'recurring');
    if (!isExtra) return false;
    if (new Date(`${t.date}T12:00:00Z`).getTime() < limitMs) return false;
    // Se já houve aporte no mesmo dia ou depois, consideramos que o dinheiro foi direcionado
    if (lastAporteDate && lastAporteDate >= t.date) return false;
    return true;
  });
}

/** Data média ponderada das aplicações depois de um novo aporte (define a faixa do IR). */
export function weightedAppliedAt(
  prevAppliedIso: string,
  prevValue: number,
  addValue: number,
  todayIso: string
): string {
  const dayMs = 24 * 60 * 60 * 1000;
  const prevMs = new Date(`${prevAppliedIso}T12:00:00Z`).getTime();
  const todayMs = new Date(`${todayIso}T12:00:00Z`).getTime();
  const total = prevValue + addValue;
  const weightedMs = total > 0 ? prevMs + ((todayMs - prevMs) * addValue) / total : todayMs;
  return new Date(Math.round(weightedMs / dayMs) * dayMs).toISOString().slice(0, 10);
}
