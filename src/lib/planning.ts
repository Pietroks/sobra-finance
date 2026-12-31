// Cálculos que alimentam o Início e a aba Investir a partir do estado do app.
// Ficam fora dos componentes para poderem ser testados.
import type { FinanceState, MarketRates } from '../types/finance';
import { computeMonthlySummary, type MonthlySummary } from './financeMath';
import { shiftMonth } from './format';
import { estimatePortfolioYield } from './investmentResearch';
import {
  computeFinancialHealth,
  futureInstallmentDebt,
  isCardCollateral,
  isGoalInvestment,
} from './health';

export interface PlanBaseline {
  mandatory: number; // média das contas obrigatórias dos próximos 6 meses
  surplus: number; // sobra típica de um mês com renda (renda − fixas − dia a dia)
  income: number; // renda média dos meses com renda
  incomeMandatory: number; // fixas médias só dos meses com renda
}

/** Base do plano de investimentos: média dos próximos 6 meses (o mês atual pode estar quase todo pago). */
export function computePlanBaseline(
  state: FinanceState,
  currentMonthKey: string,
  variableMonthly: number
): PlanBaseline {
  let mandatorySum = 0;
  const mandatories: number[] = [];
  const incomes: number[] = [];
  for (let i = 1; i <= 6; i += 1) {
    const s = computeMonthlySummary(state, shiftMonth(currentMonthKey, i));
    mandatorySum += s.mandatoryTotal;
    const income = s.incomeReceived + s.incomePending;
    if (income > 0) {
      mandatories.push(s.mandatoryTotal);
      incomes.push(income);
    }
  }
  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const income = avg(incomes);
  const incomeMandatory = avg(mandatories);
  return {
    mandatory: Number((mandatorySum / 6).toFixed(2)),
    surplus: Number((income > 0 ? income - incomeMandatory - variableMonthly : 0).toFixed(2)),
    income: Number(income.toFixed(2)),
    incomeMandatory: Number(incomeMandatory.toFixed(2)),
  };
}

/** Reserva que dá para usar logo: liquidez diária/D+1, sem cofrinhos e sem a garantia do cartão. */
export function liquidReserveValue(state: FinanceState, rates: MarketRates): number {
  return state.investments
    .filter(
      (i) =>
        !isGoalInvestment(i) &&
        !isCardCollateral(i) &&
        (i.liquidity === 'imediata_d0' || i.liquidity === 'd1')
    )
    .reduce((s, i) => s + estimatePortfolioYield(i, rates).estimatedCurrentValue, 0);
}

/** Índice de saúde financeira com os valores estimados de hoje dos investimentos. */
export function computeHealthForState(params: {
  state: FinanceState;
  rates: MarketRates;
  baseline: PlanBaseline;
  currentMonthSummary: MonthlySummary;
  currentMonthKey: string;
  variableMonthly: number;
}) {
  const { state, rates, baseline, currentMonthSummary, currentMonthKey, variableMonthly } = params;
  return computeFinancialHealth({
    liquidReserve: liquidReserveValue(state, rates),
    reserveBaseMandatory: baseline.mandatory || currentMonthSummary.mandatoryTotal,
    typicalMandatory: baseline.incomeMandatory,
    typicalVariable: variableMonthly,
    typicalIncome: baseline.income,
    typicalSurplus: baseline.surplus,
    debtTotal: futureInstallmentDebt(state, currentMonthKey) + currentMonthSummary.overdueTotal,
  });
}
