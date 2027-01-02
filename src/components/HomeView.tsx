'use client';

import { useState } from 'react';
import { Check, Pencil, PiggyBank, Plus, RefreshCw, X } from 'lucide-react';
import { ExpenseCategory, FinanceState, InvestmentItem, RecurringBill, Transaction } from '../types/finance';
import {
  dailyAllowance,
  FutureMonthProjection,
  isBillActiveForMonth,
  MonthlySummary,
  OverdueItem,
  VariableSpendingEstimate,
} from '../lib/financeMath';
import { FinancialHealth } from '../lib/health';
import { HomeInsights } from './HomeInsights';
import { BudgetCard } from './BudgetCard';
import { BankSyncCard } from './BankSyncCard';
import { BankCheckCard } from './BankCheckCard';
import {
  dueDayInMonth,
  formatBRL,
  formatCurrencyMask,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
  getTodayISO,
  numberToCurrencyMask,
  parseBRLInput,
} from '../lib/format';

interface HomeViewProps {
  state: FinanceState;
  health: FinancialHealth | null;
  onSaveToReserve: (amount: number) => Promise<boolean>;
  summary: MonthlySummary;
  futureProjection: FutureMonthProjection | null;
  futureProjectionCertain: FutureMonthProjection | null;
  variableSpending: VariableSpendingEstimate;
  onUpdateAccountPrefs: (patch: { variableBudget?: number | null; bankChecked?: boolean }) => Promise<boolean>;
  onSyncBank: () => Promise<string | null>;
  onSetCategory: (txId: string, category: ExpenseCategory) => Promise<boolean>;
  onLinkBankInvestment: (bankId: string, investmentId: string | null) => Promise<string | null>;
  onUpdateInvestment: (id: string, patch: Partial<InvestmentItem>) => Promise<boolean>;
  estimateInvestment: (inv: InvestmentItem) => number;
  monthTransactions: Transaction[];
  overdueItems: OverdueItem[];
  existingRuleIdsInMonth: Set<string>;
  isCurrentMonth: boolean;
  hideValues: boolean;
  busyPayIds: Set<string>;
  onGoToCurrentMonth: () => void;
  onReconcileTodayBalance: (targetTodayBalance: number) => void;
  onTogglePaid: (txId: string) => void;
  onPayRecurringBill: (bill: RecurringBill, targetMonthKey?: string) => void;
  onAdjustPendingTx: (txId: string, amount: number, isPaid: boolean) => Promise<boolean>;
  onAdjustRecurringBillMonth: (
    bill: RecurringBill,
    amount: number,
    isPaid: boolean,
    targetMonthKey?: string
  ) => Promise<boolean>;
  onDepositGoal: (inv: InvestmentItem, amount: number) => void;
  onGoToPortfolio: () => void;
  onOpenQuickAdd: (kind: 'expense' | 'income') => void;
  onGoToInvestSimulator: () => void;
  onGoToBills: () => void;
  onGoToVariableExpenses: () => void;
}

type UnifiedMandatoryItem =
  | { kind: 'tx'; id: string; day: number; tx: Transaction; overdueMonth?: string }
  | { kind: 'bill'; id: string; day: number; bill: RecurringBill; overdueMonth?: string };

export function HomeView({
  state,
  health,
  onSaveToReserve,
  summary,
  futureProjection,
  futureProjectionCertain,
  variableSpending,
  onUpdateAccountPrefs,
  onSyncBank,
  onSetCategory,
  onLinkBankInvestment,
  onUpdateInvestment,
  estimateInvestment,
  monthTransactions,
  overdueItems,
  existingRuleIdsInMonth,
  isCurrentMonth,
  hideValues,
  busyPayIds,
  onGoToCurrentMonth,
  onReconcileTodayBalance,
  onTogglePaid,
  onPayRecurringBill,
  onAdjustPendingTx,
  onAdjustRecurringBillMonth,
  onDepositGoal,
  onGoToPortfolio,
  onOpenQuickAdd,
  onGoToInvestSimulator,
  onGoToBills,
  onGoToVariableExpenses,
}: HomeViewProps) {
  const [editingBalance, setEditingBalance] = useState(false);
  const [heroSyncing, setHeroSyncing] = useState(false);
  const [heroSyncMsg, setHeroSyncMsg] = useState<string | null>(null);
  const [balanceInput, setBalanceInput] = useState(String(summary.currentCashBalance.toFixed(2)));
  const [balanceIsNegative, setBalanceIsNegative] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const [adjustingItemId, setAdjustingItemId] = useState<string | null>(null);
  const [adjustAmountStr, setAdjustAmountStr] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const todayDay = new Date().getDate();

  const pendingMandatoryTxs = monthTransactions.filter(
    (t) => t.kind === 'expense' && t.isMandatory && !t.isPaid
  );

  const unmaterializedMandatoryBills = state.recurringBills.filter(
    (b) =>
      isBillActiveForMonth(b, summary.monthKey) &&
      b.kind === 'expense' &&
      b.isMandatory &&
      !existingRuleIdsInMonth.has(b.id)
  );

  // Contas atrasadas de meses anteriores vêm primeiro (day 0)
  const overdueUnified: UnifiedMandatoryItem[] = isCurrentMonth
    ? overdueItems.map((o) =>
        o.kind === 'tx'
          ? { kind: 'tx' as const, id: o.tx.id, day: 0, tx: o.tx, overdueMonth: o.tx.monthKey }
          : {
              kind: 'bill' as const,
              id: `${o.bill.id}:${o.monthKey}`,
              day: 0,
              bill: o.bill,
              overdueMonth: o.monthKey,
            }
      )
    : [];

  const upcomingItems: UnifiedMandatoryItem[] = [
    ...overdueUnified,
    ...pendingMandatoryTxs.map((tx) => ({
      kind: 'tx' as const,
      id: tx.id,
      day: Number(tx.date.slice(8, 10)) || 1,
      tx,
    })),
    ...unmaterializedMandatoryBills.map((bill) => ({
      kind: 'bill' as const,
      id: bill.id,
      day: dueDayInMonth(bill.dayOfMonth, summary.monthKey),
      bill,
    })),
  ].sort((a, b) => a.day - b.day);

  const monthlyGoals = state.investments.filter((inv) => (inv.monthlyGoal ?? 0) > 0);
  const depositedGoalIds = new Set(
    monthTransactions
      .filter((t) => t.notes?.startsWith('cofrinho:'))
      .map((t) => t.notes!.slice('cofrinho:'.length))
  );

  const hasAnyMandatorySetup =
    state.recurringBills.some((b) => b.active && b.isMandatory) ||
    monthTransactions.some((t) => t.kind === 'expense' && t.isMandatory);

  const isFutureMonth = Boolean(futureProjection && !isCurrentMonth);

  // Mês atual: Sobra ancorada no saldo de hoje.
  // Mês futuro: Sobra prevista herdando o saldo dos meses anteriores e já sem os gastos livres.
  // Mês passado: Fluxo histórico (Entradas - Obrigatórias).
  const monthTotalIncome = summary.incomeReceived + summary.incomePending;
  const monthFlowNet = monthTotalIncome - summary.mandatoryTotal;
  const heroValue = isCurrentMonth
    ? summary.availableAfterMandatory
    : isFutureMonth && futureProjectionCertain
      ? futureProjectionCertain.projectedEndOfMonth // só o que está lançado
      : monthFlowNet;

  // Estimativa: a sobra se os gastos do dia a dia seguirem a média (não é valor certo)
  const estimatedEnd = isFutureMonth && futureProjection ? futureProjection.projectedEndOfMonth : null;
  const estimatedSpending =
    estimatedEnd !== null && futureProjectionCertain
      ? Number((futureProjectionCertain.projectedEndOfMonth - estimatedEnd).toFixed(2))
      : 0;

  const allowance = isCurrentMonth ? dailyAllowance(summary, getTodayISO()) : null;

  const isPositive = heroValue > 0;
  const isNegative = heroValue < 0;

  const barLeftValue =
    isCurrentMonth || isFutureMonth ? summary.mandatoryPending : summary.mandatoryTotal;
  const totalBase = Math.max(barLeftValue + Math.max(heroValue, 0), 1);
  const leftPct = Math.min(100, Math.max(0, (barLeftValue / totalBase) * 100));
  const freePct = isPositive ? Math.max(0, 100 - leftPct) : 0;

  const shortAccountLabel = state.accountName.split('(')[0].trim() || 'Em conta';

  function openBalanceEditor() {
    setBalanceError(null);
    setBalanceIsNegative(summary.currentCashBalance < 0);
    setBalanceInput(numberToCurrencyMask(summary.currentCashBalance));
    setEditingBalance(true);
  }

  function handleSaveBalance(e: React.FormEvent) {
    e.preventDefault();
    const rawVal = balanceInput.trim() === '' ? 0 : parseBRLInput(balanceInput);
    if (!Number.isFinite(rawVal)) {
      setBalanceError('Digite um valor numérico válido.');
      return;
    }
    const signedVal = balanceIsNegative && rawVal > 0 ? -rawVal : rawVal;
    setBalanceError(null);
    onReconcileTodayBalance(signedVal);
    setEditingBalance(false);
  }

  function openItemAdjust(item: UnifiedMandatoryItem) {
    const currentAmount = item.kind === 'tx' ? item.tx.amount : item.bill.amount;
    setAdjustError(null);
    setAdjustAmountStr(numberToCurrencyMask(currentAmount));
    setAdjustingItemId((prev) => (prev === item.id ? null : item.id));
  }

  async function submitItemAdjust(item: UnifiedMandatoryItem, markAsPaid: boolean) {
    const amount = parseBRLInput(adjustAmountStr);
    if (!Number.isFinite(amount) || amount <= 0) {
      setAdjustError('Informe um valor maior que zero.');
      return;
    }
    setAdjustError(null);
    const ok =
      item.kind === 'tx'
        ? await onAdjustPendingTx(item.tx.id, amount, markAsPaid)
        : await onAdjustRecurringBillMonth(item.bill, amount, markAsPaid, item.overdueMonth);
    if (ok) {
      setAdjustingItemId(null);
    }
  }

  return (
    <div className="space-y-5 pb-28">
      {/* HERO FOCAL */}
      <section className="pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            {isCurrentMonth
              ? 'Sobra livre do mês'
              : isFutureMonth
                ? `Sobra prevista em ${formatMonthLabel(summary.monthKey)}`
                : `Fluxo de ${formatMonthLabel(summary.monthKey)}`}
          </span>
          {isCurrentMonth && state.bank?.configured ? (
            <button
              type="button"
              disabled={heroSyncing}
              onClick={async () => {
                setHeroSyncing(true);
                setHeroSyncMsg(null);
                setHeroSyncMsg(await onSyncBank());
                setHeroSyncing(false);
              }}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition hover:text-ink disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-mint ${heroSyncing ? 'animate-spin' : ''}`} />
              {heroSyncing ? 'Buscando no banco...' : 'Sincronizar saldo'}
            </button>
          ) : isCurrentMonth ? (
            <button
              type="button"
              onClick={() => (editingBalance ? setEditingBalance(false) : openBalanceEditor())}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition hover:text-ink"
            >
              <Pencil className="h-3.5 w-3.5 text-mint" />
              Conciliar saldo
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToCurrentMonth}
              className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-mint/30 bg-mint/10 px-3.5 text-xs font-semibold text-mint"
            >
              Voltar p/ hoje
            </button>
          )}
        </div>

        <h1
          className={`font-mono-num mt-1.5 text-[36px] font-bold leading-none tracking-tight sm:text-[42px] ${
            isNegative ? 'text-coral' : isPositive ? 'text-mint' : 'text-ink'
          }`}
        >
          {formatBRL(heroValue, hideValues)}
        </h1>

        {isCurrentMonth && heroSyncMsg && (
          <p role="status" className="mt-2 rounded-xl border border-mint/30 bg-mint/10 px-3 py-2 text-[11px] leading-relaxed text-ink">
            {heroSyncMsg}
          </p>
        )}

        <p className="mt-2 text-[13px] text-ink-secondary">
          {isFutureMonth
            ? isNegative
              ? 'Só com o que está lançado, as contas deste mês não fecham'
              : 'Só com o que está lançado: entradas e contas, sem gastos do dia a dia'
            : !isCurrentMonth
              ? 'Fluxo do mês (entradas − contas obrigatórias)'
              : isNegative
                ? 'Falta cobrir obrigações pendentes deste mês'
                : 'Depois de pagar o que ainda falta neste mês'}
        </p>

        {allowance && (
          <p className="mt-1.5 text-[13px] text-ink">
            Dá para gastar{' '}
            <strong className="font-mono-num whitespace-nowrap">
              {formatBRL(allowance.perDay, hideValues)}
            </strong>{' '}
            {allowance.daysLeft === 1 ? 'hoje, último dia do mês' : `por dia nos ${allowance.daysLeft} dias que faltam`}
          </p>
        )}

        {editingBalance && isCurrentMonth && (
          <form
            onSubmit={handleSaveBalance}
            className="mt-3.5 space-y-2 rounded-2xl border border-mint/50 bg-surface p-3"
          >
            <label
              htmlFor="home-reconcile-balance"
              className="block text-xs font-medium text-ink-secondary"
            >
              Quanto você tem na conta <strong className="text-ink">hoje</strong>? (R$)
            </label>
            {balanceError && (
              <p role="alert" className="text-xs font-semibold text-coral">
                {balanceError}
              </p>
            )}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBalanceIsNegative((v) => !v)}
                  aria-label={
                    balanceIsNegative ? 'Mudar para saldo positivo' : 'Mudar para saldo negativo'
                  }
                  className={`font-mono-num flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-base font-bold transition ${
                    balanceIsNegative
                      ? 'border-coral/50 bg-coral/15 text-coral'
                      : 'border-hairline bg-surface-elevated text-ink-secondary hover:text-ink'
                  }`}
                >
                  {balanceIsNegative ? '−' : '+'}
                </button>
                <div className="flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                  <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                  <input
                    id="home-reconcile-balance"
                    type="text"
                    inputMode="numeric"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(formatCurrencyMask(e.target.value))}
                    placeholder="0,00"
                    className="font-mono-num w-full min-w-0 bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBalance(false)}
                  className="h-11 rounded-xl border border-hairline bg-surface-elevated text-xs font-semibold text-ink-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-mint text-xs font-bold text-obsidian"
                >
                  Salvar saldo
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* TRILHA PROPORCIONAL MOBILE-FIRST (3 colunas simétricas, nunca quebra linha) */}
      <section className="rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-elevated">
          {isNegative ? (
            <div className="h-full w-full rounded-full bg-coral transition-all duration-300" />
          ) : (
            <>
              {leftPct > 0 && (
                <div
                  className="h-full rounded-l-full bg-amber-bill transition-all duration-300"
                  style={{ width: `${leftPct}%` }}
                />
              )}
              {freePct > 0 && (
                <div
                  className="h-full rounded-r-full bg-mint transition-all duration-300"
                  style={{ width: `${freePct}%` }}
                />
              )}
            </>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => (isCurrentMonth ? openBalanceEditor() : onGoToCurrentMonth())}
            className="min-h-[44px] min-w-0 text-left"
          >
            <span className="block truncate text-[11px] font-medium text-ink-secondary">
              {isCurrentMonth ? shortAccountLabel : isFutureMonth ? 'Início do mês' : 'Entradas'}
            </span>
            <span className="font-mono-num mt-0.5 block whitespace-nowrap text-xs font-bold text-ink sm:text-[13px]">
              {formatBRL(
                isCurrentMonth
                  ? summary.currentCashBalance
                  : isFutureMonth && futureProjectionCertain
                    ? futureProjectionCertain.openingBalance
                    : monthTotalIncome,
                hideValues
              )}
            </span>
          </button>

          <button type="button" onClick={onGoToBills} className="min-h-[44px] min-w-0 text-center">
            <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap text-[11px] font-medium text-ink-secondary">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-bill" />
              {isCurrentMonth || isFutureMonth ? 'Faltam' : 'Obrigat.'}
            </span>
            <span className="font-mono-num mt-0.5 block whitespace-nowrap text-xs font-bold text-ink sm:text-[13px]">
              {formatBRL(barLeftValue, hideValues)}
            </span>
          </button>

          <div className="min-w-0 text-right">
            <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px] font-medium text-ink-secondary">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isNegative ? 'bg-coral' : isPositive ? 'bg-mint' : 'bg-ink-muted'
                }`}
              />
              {isNegative ? 'Falta' : isCurrentMonth || isFutureMonth ? 'Sobra' : 'Saldo'}
            </span>
            <span
              className={`font-mono-num mt-0.5 block whitespace-nowrap text-xs font-bold sm:text-[13px] ${
                isNegative ? 'text-coral' : isPositive ? 'text-mint' : 'text-ink'
              }`}
            >
              {formatBRL(heroValue, hideValues)}
            </span>
          </div>
        </div>

        {(isCurrentMonth || isFutureMonth) && summary.incomePending > 0 && (
          <p className="mt-2.5 border-t border-hairline pt-2 text-[11px] text-ink-secondary">
            Inclui{' '}
            <strong className="font-mono-num text-mint">
              +{formatBRL(summary.incomePending, hideValues)}
            </strong>{' '}
            de entradas previstas a receber neste mês.
          </p>
        )}
        {isFutureMonth && estimatedEnd !== null && estimatedSpending > 0 && (
          <div className="mt-2.5 rounded-xl border border-dashed border-amber-bill/50 bg-amber-bill/5 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-bill">
                Estimativa (não é valor certo)
              </span>
              <span
                className={`font-mono-num text-sm font-bold italic ${
                  estimatedEnd < 0 ? 'text-coral' : 'text-amber-bill'
                }`}
              >
                ≈ {formatBRL(estimatedEnd, hideValues)}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
              Se os gastos do dia a dia seguirem{' '}
              {variableSpending.source === 'budget'
                ? 'o seu teto'
                : variableSpending.source === 'history'
                  ? variableSpending.months === 1
                    ? 'o último mês'
                    : `a média dos últimos ${variableSpending.months} meses`
                  : 'o ritmo deste mês'}{' '}
              (~{formatBRL(variableSpending.monthly, hideValues)}/mês), a sobra fica em torno desse valor.
              {estimatedEnd < 0
                ? ` Nesse ritmo faltariam ~${formatBRL(-estimatedEnd, hideValues)}: gaste menos ou planeje um resgate.`
                : ''}
            </p>
          </div>
        )}
        {isFutureMonth && futureProjectionCertain && (
          <details className="mt-2.5 border-t border-hairline pt-2 text-[11px] text-ink-secondary">
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-ink">
              Como chegamos nesse valor
            </summary>
            {(() => {
              const fc = futureProjectionCertain;
              const currentKey = getMonthKey();
              const between = Number((fc.openingBalance - fc.currentMonthEnd).toFixed(2));
              type Row = { label: string; value: number; strong?: boolean; estimate?: boolean };
              const rows: Row[] = [
                { label: 'Saldo em conta hoje', value: fc.todayBalance },
                ...(fc.currentMonthPendingNet !== 0
                  ? [
                      {
                        label: `Entradas − contas que ainda faltam em ${formatMonthLabel(currentKey)}`,
                        value: fc.currentMonthPendingNet,
                      },
                    ]
                  : []),
                ...(Math.abs(between) >= 0.01
                  ? [{ label: 'Entradas − contas dos meses entre um e outro', value: between }]
                  : []),
                {
                  label: `Início de ${formatMonthLabel(summary.monthKey)}`,
                  value: fc.openingBalance,
                  strong: true,
                },
                ...(fc.monthInflows !== 0
                  ? [{ label: 'Entradas e resgates previstos no mês', value: fc.monthInflows }]
                  : []),
                { label: 'Contas obrigatórias do mês', value: -fc.monthMandatory },
                ...(fc.monthVariable > 0
                  ? [{ label: 'Gastos do dia a dia já lançados no mês', value: -fc.monthVariable }]
                  : []),
                {
                  label: `Sobra com o que está lançado`,
                  value: fc.projectedEndOfMonth,
                  strong: true,
                },
                ...(estimatedEnd !== null && estimatedSpending > 0
                  ? [
                      {
                        label: `Gastos do dia a dia estimados até o fim de ${formatMonthLabel(summary.monthKey)}`,
                        value: -estimatedSpending,
                        estimate: true,
                      },
                      { label: 'Sobra estimada', value: estimatedEnd, strong: true, estimate: true },
                    ]
                  : []),
              ];
              return (
                <ul className="mt-1 space-y-1">
                  {rows.map((r) => (
                    <li
                      key={r.label}
                      className={`flex justify-between gap-3 ${r.strong ? 'border-t border-hairline pt-1 font-semibold' : ''} ${
                        r.estimate ? 'italic text-amber-bill' : r.strong ? 'text-ink' : ''
                      }`}
                    >
                      <span>{r.label}</span>
                      <span className="font-mono-num shrink-0">
                        {r.estimate ? '≈ ' : ''}
                        {r.value > 0 && !r.strong ? '+' : ''}
                        {formatBRL(r.value, hideValues)}
                      </span>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </details>
        )}
      </section>

      {/* AÇÕES PRIMÁRIAS EM PÍLULA */}
      <section className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onOpenQuickAdd('expense')}
          className="flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-hairline bg-surface-elevated px-3 text-sm font-semibold text-ink transition hover:bg-surface-hover active:scale-[0.98]"
        >
          Registrar gasto
        </button>

        {!hasAnyMandatorySetup ? (
          <button
            type="button"
            onClick={onGoToBills}
            className="flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-mint px-3 text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.98]"
          >
            Cadastrar fixa
          </button>
        ) : isPositive ? (
          <button
            type="button"
            onClick={onGoToInvestSimulator}
            className="flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-mint px-3 text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.98]"
          >
            Investir sobra
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToBills}
            className="flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-amber-bill/40 bg-amber-bill/15 px-3 text-sm font-bold text-amber-bill transition hover:bg-amber-bill/20 active:scale-[0.98]"
          >
            Ver obrigações
          </button>
        )}
      </section>

      {isCurrentMonth && (
        <BudgetCard
          budget={state.variableBudget}
          summary={summary}
          variableSpending={variableSpending}
          hideValues={hideValues}
          onSaveBudget={(v) => onUpdateAccountPrefs({ variableBudget: v })}
        />
      )}

      {isCurrentMonth && (
        <HomeInsights
          state={state}
          summary={summary}
          health={health}
          hideValues={hideValues}
          onSaveToReserve={onSaveToReserve}
        />
      )}

      {isCurrentMonth && state.bank?.configured && (
        <BankSyncCard
          bank={state.bank}
          transactions={state.transactions}
          investments={state.investments}
          estimatedValue={estimateInvestment}
          hideValues={hideValues}
          onSync={onSyncBank}
          onSetCategory={onSetCategory}
          onLinkInvestment={onLinkBankInvestment}
        />
      )}

      {isCurrentMonth && !state.bank?.configured && (
        <BankCheckCard
          accountLabel={shortAccountLabel}
          currentBalance={summary.currentCashBalance}
          investments={state.investments}
          estimatedValue={estimateInvestment}
          lastBankCheckAt={state.lastBankCheckAt}
          hideValues={hideValues}
          onReconcileTodayBalance={onReconcileTodayBalance}
          onUpdateInvestment={onUpdateInvestment}
          onMarkChecked={() => onUpdateAccountPrefs({ bankChecked: true })}
        />
      )}

      {/* PRÓXIMAS OBRIGATÓRIAS */}
      <section>
        <div className="mb-2 flex items-center justify-between px-0.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
            Próximas obrigatórias
          </h2>
          <button
            type="button"
            onClick={onGoToBills}
            className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-mint hover:underline"
          >
            Gerenciar fixas
          </button>
        </div>

        {upcomingItems.length === 0 ? (
          !hasAnyMandatorySetup ? (
            <div className="space-y-3 rounded-2xl border border-hairline bg-surface p-4">
              <p className="text-sm font-bold text-ink">Configure seu mês em 2 passos</p>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Cadastre suas contas obrigatórias (aluguel, fatura do cartão, internet) para o Sobra
                calcular automaticamente quanto sobra livre.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => (isCurrentMonth ? openBalanceEditor() : onGoToCurrentMonth())}
                  className={`inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold ${
                    summary.currentCashBalance > 0
                      ? 'border-mint/35 bg-mint/10 text-mint'
                      : 'border-hairline bg-surface-elevated text-ink'
                  }`}
                >
                  {summary.currentCashBalance > 0 && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  1. Saldo de hoje
                </button>
                <button
                  type="button"
                  onClick={onGoToBills}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-mint px-4 text-xs font-bold text-obsidian"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  2. Primeira conta fixa
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-hairline bg-surface px-4 py-5 text-center">
              <p className="text-xs font-semibold text-ink">
                Todas as contas obrigatórias deste mês estão pagas!
              </p>
              <p className="mt-1 text-[11px] text-ink-secondary">
                {isPositive
                  ? 'Toque em "Investir sobra" para simular onde aplicar seu saldo livre.'
                  : 'Você pode revisar ou adicionar contas em Gerenciar fixas.'}
              </p>
            </div>
          )
        ) : (
          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
            {upcomingItems.map((item) => {
              const isOverdue = Boolean(item.overdueMonth) || (isCurrentMonth && item.day < todayDay);
              const isBusy = busyPayIds.has(item.kind === 'bill' ? item.bill.id : item.id);
              const isAdjusting = adjustingItemId === item.id;
              const title = item.kind === 'tx' ? item.tx.title : item.bill.title;
              const amount = item.kind === 'tx' ? item.tx.amount : item.bill.amount;
              const isCardEstimate = item.kind === 'bill' && item.bill.category === 'cartao';
              const dayStr =
                item.kind === 'tx'
                  ? formatShortDate(item.tx.date).slice(0, 2)
                  : String(
                      dueDayInMonth(item.bill.dayOfMonth, item.overdueMonth ?? summary.monthKey)
                    ).padStart(2, '0');

              return (
                <div
                  key={item.id}
                  className={`px-3.5 py-3 ${isBusy ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          item.kind === 'tx'
                            ? onTogglePaid(item.tx.id)
                            : onPayRecurringBill(item.bill, item.overdueMonth)
                        }
                        className="group -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated disabled:opacity-50"
                        aria-label={`Marcar ${title} como pago`}
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong bg-transparent transition group-hover:border-mint">
                          <Check className="h-3.5 w-3.5 text-mint opacity-0 transition group-hover:opacity-100" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-ink">{title}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isOverdue ? 'bg-coral' : 'bg-amber-bill'
                            }`}
                          />
                          <span className={isOverdue ? 'font-semibold text-coral' : ''}>
                            {item.overdueMonth
                              ? `Atrasada • ${dayStr}/${item.overdueMonth.slice(5, 7)}`
                              : isOverdue
                                ? `Venceu dia ${dayStr}`
                                : `Dia ${dayStr}`}
                          </span>
                          {isCardEstimate ? (
                            <span className="truncate font-medium text-amber-bill">
                              • Estimativa
                            </span>
                          ) : item.kind === 'bill' ? (
                            <span className="truncate text-ink-muted">• Fixa</span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="font-mono-num whitespace-nowrap text-sm font-semibold text-ink">
                        {formatBRL(amount, hideValues)}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openItemAdjust(item)}
                        aria-label={`Ajustar valor de ${title} em ${formatMonthLabel(summary.monthKey)}`}
                        aria-expanded={isAdjusting}
                        className={`-mr-2 flex h-11 w-11 items-center justify-center rounded-full transition ${
                          isAdjusting
                            ? 'bg-surface-elevated text-mint'
                            : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
                        }`}
                      >
                        {isAdjusting ? <X className="h-4 w-4" /> : <Pencil className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  {isAdjusting && (
                    <div className="mt-2.5 space-y-2.5 rounded-xl border border-hairline bg-obsidian p-3">
                      <div>
                        <label
                          htmlFor={`adjust-amt-${item.id}`}
                          className="block text-[11px] font-medium text-ink-secondary"
                        >
                          Valor fechado em{' '}
                          <strong className="text-ink">{formatMonthLabel(summary.monthKey)}</strong>{' '}
                          (R$)
                        </label>
                        {item.kind === 'bill' && (
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            Altera só este mês — os próximos mantêm {formatBRL(item.bill.amount, hideValues)}.
                          </p>
                        )}
                      </div>

                      {adjustError && (
                        <p role="alert" className="text-xs font-semibold text-coral">
                          {adjustError}
                        </p>
                      )}

                      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 focus-within:border-mint">
                        <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                        <input
                          id={`adjust-amt-${item.id}`}
                          type="text"
                          inputMode="numeric"
                          placeholder="0,00"
                          value={adjustAmountStr}
                          onChange={(e) => setAdjustAmountStr(formatCurrencyMask(e.target.value))}
                          className="font-mono-num w-full min-w-0 bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void submitItemAdjust(item, false)}
                          className="h-11 rounded-full border border-hairline bg-surface-elevated text-xs font-semibold text-ink transition hover:bg-surface-hover disabled:opacity-60"
                        >
                          Salvar valor
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void submitItemAdjust(item, true)}
                          className="h-11 rounded-full bg-mint text-xs font-bold text-obsidian transition hover:brightness-105 disabled:opacity-60"
                        >
                          Salvar e pagar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* COFRINHOS DO MÊS (OPCIONAL — EM MENTA, NUNCA COR DE DÍVIDA) */}
      {monthlyGoals.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between px-0.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              <PiggyBank className="h-3.5 w-3.5 text-mint" />
              Cofrinhos do mês (opcional)
            </h2>
            <button
              type="button"
              onClick={onGoToPortfolio}
              className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-mint hover:underline"
            >
              Ver carteira
            </button>
          </div>

          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
            {monthlyGoals.map((goal) => {
              const monthlyAmt = goal.monthlyGoal ?? 0;
              const targetAmt = goal.targetAmount ?? 0;
              const pct =
                targetAmt > 0 ? Math.min(100, Math.round((goal.currentValue / targetAmt) * 100)) : 0;
              const isDeposited = depositedGoalIds.has(goal.id);
              const isBusy = busyPayIds.has(goal.id);

              return (
                <div
                  key={goal.id}
                  className={`space-y-2 px-4 py-3.5 ${isBusy ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-ink">{goal.name}</p>
                      <p className="mt-0.5 truncate text-xs text-ink-secondary">
                        {goal.institution}
                        {targetAmt > 0
                          ? ` • ${formatBRL(goal.currentValue, hideValues)} de ${formatBRL(targetAmt, hideValues)}`
                          : ` • ${formatBRL(goal.currentValue, hideValues)} guardado`}
                      </p>
                    </div>

                    {isDeposited ? (
                      <span className="inline-flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-mint/30 bg-mint/10 px-3 text-xs font-bold text-mint">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        Guardado
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDepositGoal(goal, monthlyAmt)}
                        className="h-11 shrink-0 whitespace-nowrap rounded-full border border-mint/40 bg-mint/15 px-3.5 text-xs font-bold text-mint transition hover:bg-mint/25 active:scale-[0.98] disabled:opacity-50"
                      >
                        Guardar {formatBRL(monthlyAmt, hideValues)}
                      </button>
                    )}
                  </div>

                  {targetAmt > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className="h-full rounded-full bg-mint transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* RESUMO COMPACTO DO MÊS */}
      <section className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onGoToVariableExpenses}
          className="min-h-[44px] min-w-0 rounded-2xl border border-hairline bg-surface px-3.5 py-3 text-left transition hover:bg-surface-elevated"
        >
          <span className="block truncate text-[11px] font-medium text-ink-secondary">
            Gastos livres
          </span>
          <p className="font-mono-num mt-1 whitespace-nowrap text-sm font-bold text-ink sm:text-base">
            {formatBRL(summary.variableTotal, hideValues)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('income')}
          className="min-h-[44px] min-w-0 rounded-2xl border border-hairline bg-surface px-3.5 py-3 text-left transition hover:bg-surface-elevated"
        >
          <span className="block truncate text-[11px] font-medium text-ink-secondary">
            Entradas no mês
          </span>
          <p className="font-mono-num mt-1 whitespace-nowrap text-sm font-bold text-mint sm:text-base">
            +{formatBRL(monthTotalIncome, hideValues)}
          </p>
        </button>
      </section>
    </div>
  );
}
