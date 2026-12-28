import { Transaction } from '../types/finance';

export type PlannedMatch =
  | { type: 'convert'; tx: Transaction } // o planejado vira o lançamento real
  | { type: 'partial'; tx: Transaction; remaining: number }; // só parte foi feita: o resto segue planejado

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Encontra o aporte/resgate planejado que corresponde a este movimento. Só casa quando o título
 * cita o investimento, ou quando existe um único planejado com exatamente o mesmo valor.
 */
export function matchPlannedMovement(
  transactions: Transaction[],
  delta: number, // < 0 aporte (sai da conta), > 0 resgate (volta para a conta)
  invName: string,
  monthKey: string
): PlannedMatch | null {
  const amount = Math.abs(delta);
  const kind = delta < 0 ? 'expense' : 'income';
  const candidates = transactions.filter(
    (t) =>
      t.category === 'investimento' && !t.isPaid && t.monthKey === monthKey && t.kind === kind
  );
  const name = normalize(invName);
  const byName = name
    ? candidates.find((t) => ` ${normalize(t.title)} `.includes(` ${name} `))
    : undefined;
  const sameAmount = candidates.filter((t) => Math.abs(t.amount - amount) < 0.005);
  const tx = byName ?? (sameAmount.length === 1 ? sameAmount[0] : undefined);
  if (!tx) return null;
  const remaining = Number((tx.amount - amount).toFixed(2));
  return remaining > 0 ? { type: 'partial', tx, remaining } : { type: 'convert', tx };
}
