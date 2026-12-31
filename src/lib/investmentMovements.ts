// Como um aporte, um resgate parcial ou uma conferência de saldo mudam um investimento.
import type { InvestmentItem } from '../types/finance';
import { weightedAppliedAt } from './health';

export type InvestmentMovementMode = 'deposit' | 'withdraw' | 'balance';

/**
 * @param estimatedValue valor estimado de hoje (saldo salvo + rendimento desde a última conferência)
 * @param value valor digitado: aporte, resgate ou novo saldo
 */
export function buildInvestmentPatch(
  inv: InvestmentItem,
  mode: InvestmentMovementMode,
  value: number,
  estimatedValue: number,
  today: string
): Partial<InvestmentItem> {
  if (mode === 'deposit') {
    // Data média ponderada das aplicações: o dinheiro novo começa na faixa de IR de 22,5%
    const appliedAt = weightedAppliedAt(inv.appliedAt || inv.startDate || today, estimatedValue, value, today);
    return {
      amountInvested: Number((inv.amountInvested + value).toFixed(2)),
      currentValue: Number((estimatedValue + value).toFixed(2)),
      startDate: today,
      appliedAt,
    };
  }
  if (mode === 'withdraw') {
    // Reduz o valor aplicado na mesma proporção do resgate (mantém o lucro proporcional)
    const share = estimatedValue > 0 ? Math.min(1, value / estimatedValue) : 1;
    return {
      amountInvested: Number(Math.max(0, inv.amountInvested * (1 - share)).toFixed(2)),
      currentValue: Number(Math.max(0, estimatedValue - value).toFixed(2)),
      startDate: today,
    };
  }
  return { currentValue: value, startDate: today };
}

/** Taxa digitada pelo usuário ("102,5") em % do CDI; poupança não tem. Valor inválido vira 100%. */
export function parseCdiInput(text: string, isPoupanca: boolean): { cdi: number | null; rateLabel: string } {
  if (isPoupanca) return { cdi: null, rateLabel: 'Poupança' };
  const parsed = Number(text.replace(',', '.'));
  const cdi = Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
  return { cdi, rateLabel: `${String(cdi).replace('.', ',')}% CDI` };
}
