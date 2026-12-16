'use client';

import { useState } from 'react';
import { ArrowRight, Check, Pencil, Plus } from 'lucide-react';
import { FinanceState, RecurringBill, Transaction } from '../types/finance';
import { MonthlySummary } from '../lib/financeMath';
import { formatBRL, formatShortDate, parseBRLInput } from '../lib/format';

interface HomeViewProps {
  state: FinanceState;
  summary: MonthlySummary;
  monthTransactions: Transaction[];
  existingRuleIdsInMonth: Set<string>;
  isCurrentMonth: boolean;
  hideValues: boolean;
  onGoToCurrentMonth: () => void;
  onReconcileTodayBalance: (targetTodayBalance: number) => void;
  onTogglePaid: (txId: string) => void;
  onPayRecurringBill: (bill: RecurringBill) => void;
  onOpenQuickAdd: (kind: 'expense' | 'income') => void;
  onGoToInvestSimulator: () => void;
  onGoToBills: () => void;
  onGoToVariableExpenses: () => void;
}

type UnifiedMandatoryItem =
  | { kind: 'tx'; day: number; tx: Transaction }
  | { kind: 'bill'; day: number; bill: RecurringBill };

export function HomeView({
  state,
  summary,
  monthTransactions,
  existingRuleIdsInMonth,
  isCurrentMonth,
  hideValues,
  onGoToCurrentMonth,
  onReconcileTodayBalance,
  onTogglePaid,
  onPayRecurringBill,
  onOpenQuickAdd,
  onGoToInvestSimulator,
  onGoToBills,
  onGoToVariableExpenses,
}: HomeViewProps) {
  const [editingBalance, setEditingBalance] = useState(false);
  const [balanceInput, setBalanceInput] = useState(String(summary.currentCashBalance.toFixed(2)));
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const pendingMandatoryTxs = monthTransactions.filter(
    (t) => t.kind === 'expense' && t.isMandatory && !t.isPaid
  );

  const unmaterializedMandatoryBills = state.recurringBills.filter(
    (b) => b.active && b.kind === 'expense' && b.isMandatory && !existingRuleIdsInMonth.has(b.id)
  );

  // Lista unificada e ordenada cronologicamente por dia de vencimento
  const upcomingItems: UnifiedMandatoryItem[] = [
    ...pendingMandatoryTxs.map((tx) => ({
      kind: 'tx' as const,
      day: Number(tx.date.slice(8, 10)) || 1,
      tx,
    })),
    ...unmaterializedMandatoryBills.map((bill) => ({
      kind: 'bill' as const,
      day: bill.dayOfMonth,
      bill,
    })),
  ].sort((a, b) => a.day - b.day);

  const hasAnyMandatorySetup =
    state.recurringBills.some((b) => b.active && b.isMandatory) ||
    monthTransactions.some((t) => t.kind === 'expense' && t.isMandatory);

  const isPositive = summary.availableAfterMandatory > 0;
  const isNegative = summary.availableAfterMandatory < 0;

  // Trilha matemática exata no instante atual: Em conta → Faltam pagar → Sobra
  const totalBase = Math.max(
    summary.mandatoryPending + Math.max(summary.availableAfterMandatory, 0),
    1
  );
  const pendingPct = Math.min(100, Math.max(0, (summary.mandatoryPending / totalBase) * 100));
  const freePct = isPositive ? Math.max(0, 100 - pendingPct) : 0;

  const shortAccountLabel = state.accountName.split('(')[0].trim() || 'Em conta';

  function openBalanceEditor() {
    setBalanceError(null);
    setBalanceInput(summary.currentCashBalance.toFixed(2).replace('.', ','));
    setEditingBalance(true);
  }

  function handleSaveBalance(e: React.FormEvent) {
    e.preventDefault();
    const val = parseBRLInput(balanceInput);
    if (!Number.isFinite(val)) {
      setBalanceError('Digite um valor numérico válido.');
      return;
    }
    setBalanceError(null);
    onReconcileTodayBalance(val);
    setEditingBalance(false);
  }

  return (
    <div className="space-y-6 pb-28">
      {/* HERO FOCAL: Sobra Livre do Mês */}
      <section className="pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
            Sobra livre do mês
          </span>
          {isCurrentMonth ? (
            <button
              type="button"
              onClick={() => (editingBalance ? setEditingBalance(false) : openBalanceEditor())}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition hover:text-ink"
            >
              <Pencil className="h-3.5 w-3.5 text-mint" />
              Conciliar saldo
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToCurrentMonth}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-mint/30 bg-mint/10 px-3.5 text-xs font-semibold text-mint"
            >
              Voltar p/ mês atual
            </button>
          )}
        </div>

        <h1
          className={`font-mono-num mt-1.5 text-[40px] font-bold leading-none tracking-tight sm:text-[44px] ${
            isNegative ? 'text-coral' : 'text-mint'
          }`}
        >
          {formatBRL(summary.availableAfterMandatory, hideValues)}
        </h1>

        <p className="mt-2.5 text-[13px] text-ink-secondary">
          {isNegative
            ? 'Falta cobrir obrigações pendentes deste mês'
            : 'Depois de pagar o que ainda falta neste mês'}
        </p>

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
            <div className="flex items-center gap-2">
              <div className="flex h-11 w-full items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                <input
                  id="home-reconcile-balance"
                  type="text"
                  inputMode="decimal"
                  value={balanceInput}
                  onChange={(e) => setBalanceInput(e.target.value)}
                  placeholder="0,00"
                  className="font-mono-num w-full bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                  autoFocus
                />
              </div>
              <button
                type="button"
                onClick={() => setEditingBalance(false)}
                className="h-11 shrink-0 rounded-xl border border-hairline bg-surface-elevated px-3 text-xs font-semibold text-ink-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-11 shrink-0 rounded-xl bg-mint px-4 text-xs font-bold text-obsidian"
              >
                Salvar
              </button>
            </div>
          </form>
        )}
      </section>

      {/* TRILHA PROPORCIONAL: Em conta → Faltam pagar → Sobra (fecha exato no dia de hoje) */}
      <section className="rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-elevated">
          {isNegative ? (
            <div className="h-full w-full rounded-full bg-coral transition-all duration-300" />
          ) : (
            <>
              {pendingPct > 0 && (
                <div
                  className="h-full rounded-l-full bg-amber-bill transition-all duration-300"
                  style={{ width: `${pendingPct}%` }}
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

        <div className="mt-4 flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => (isCurrentMonth ? openBalanceEditor() : onGoToCurrentMonth())}
            className="min-h-[44px] text-left"
          >
            <span className="block max-w-[96px] truncate text-[11px] font-medium text-ink-secondary">
              {shortAccountLabel}
            </span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-ink">
              {formatBRL(summary.currentCashBalance, hideValues)}
            </span>
          </button>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />

          <button type="button" onClick={onGoToBills} className="min-h-[44px] text-left">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
              Faltam pagar
            </span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-ink">
              {formatBRL(summary.mandatoryPending, hideValues)}
            </span>
          </button>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />

          <div className="text-right">
            <span className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-ink-secondary">
              <span
                className={`h-1.5 w-1.5 rounded-full ${isNegative ? 'bg-coral' : 'bg-mint'}`}
              />
              Sobra
            </span>
            <span
              className={`font-mono-num mt-0.5 block text-[13px] font-bold ${
                isNegative ? 'text-coral' : 'text-mint'
              }`}
            >
              {formatBRL(summary.availableAfterMandatory, hideValues)}
            </span>
          </div>
        </div>

        {summary.incomePending > 0 && (
          <p className="mt-2.5 border-t border-hairline pt-2 text-[11px] text-ink-secondary">
            Inclui{' '}
            <strong className="font-mono-num text-mint">
              +{formatBRL(summary.incomePending, hideValues)}
            </strong>{' '}
            de entradas previstas ainda a receber neste mês.
          </p>
        )}
      </section>

      {/* AÇÕES PRIMÁRIAS EM PÍLULA */}
      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenQuickAdd('expense')}
          className="flex h-12 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-sm font-semibold text-ink transition hover:bg-surface-hover active:scale-[0.98]"
        >
          Registrar gasto
        </button>

        {!hasAnyMandatorySetup ? (
          <button
            type="button"
            onClick={onGoToBills}
            className="flex h-12 items-center justify-center rounded-full bg-mint text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.98]"
          >
            Cadastrar fixa
          </button>
        ) : isPositive ? (
          <button
            type="button"
            onClick={onGoToInvestSimulator}
            className="flex h-12 items-center justify-center rounded-full bg-mint text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.98]"
          >
            Investir sobra
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToBills}
            className="flex h-12 items-center justify-center rounded-full border border-amber-bill/40 bg-amber-bill/15 text-sm font-bold text-amber-bill transition hover:bg-amber-bill/20 active:scale-[0.98]"
          >
            Ver obrigações
          </button>
        )}
      </section>

      {/* PRÓXIMAS OBRIGATÓRIAS (Ordenadas cronologicamente + Onboarding de 1º uso) */}
      <section>
        <div className="mb-2 flex items-center justify-between px-0.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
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
            {upcomingItems.map((item) =>
              item.kind === 'tx' ? (
                <div
                  key={item.tx.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onTogglePaid(item.tx.id)}
                      className="group -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                      aria-label={`Marcar ${item.tx.title} como pago`}
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong bg-transparent transition group-hover:border-mint">
                        <Check className="h-3.5 w-3.5 text-mint opacity-0 transition group-hover:opacity-100" />
                      </span>
                    </button>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-ink">{item.tx.title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
                        Dia {formatShortDate(item.tx.date).slice(0, 2)}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-[15px] font-semibold text-ink">
                    {formatBRL(item.tx.amount, hideValues)}
                  </span>
                </div>
              ) : (
                <div
                  key={item.bill.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onPayRecurringBill(item.bill)}
                      className="group -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                      aria-label={`Marcar conta fixa ${item.bill.title} como paga neste mês`}
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong bg-transparent transition group-hover:border-mint">
                        <Check className="h-3.5 w-3.5 text-mint opacity-0 transition group-hover:opacity-100" />
                      </span>
                    </button>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-ink">
                        {item.bill.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
                        Dia {String(item.bill.dayOfMonth).padStart(2, '0')} • Fixa mensal
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-[15px] font-semibold text-ink">
                    {formatBRL(item.bill.amount, hideValues)}
                  </span>
                </div>
              )
            )}
          </div>
        )}
      </section>

      {/* RESUMO COMPACTO DO MÊS */}
      <section className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onGoToVariableExpenses}
          className="min-h-[44px] rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition hover:bg-surface-elevated"
        >
          <span className="text-[11px] font-medium text-ink-secondary">Gastos livres no mês</span>
          <p className="font-mono-num mt-1 text-base font-bold text-ink">
            {formatBRL(summary.variableTotal, hideValues)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('income')}
          className="min-h-[44px] rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition hover:bg-surface-elevated"
        >
          <span className="text-[11px] font-medium text-ink-secondary">Entradas no mês</span>
          <p className="font-mono-num mt-1 text-base font-bold text-mint">
            +{formatBRL(summary.incomeReceived + summary.incomePending, hideValues)}
          </p>
        </button>
      </section>
    </div>
  );
}
