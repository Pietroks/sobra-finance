'use client';

import { useState } from 'react';
import { ArrowRight, Check, Pencil } from 'lucide-react';
import { FinanceState, RecurringBill, Transaction } from '../types/finance';
import { MonthlySummary } from '../lib/financeMath';
import { formatBRL, formatShortDate } from '../lib/format';

interface HomeViewProps {
  state: FinanceState;
  summary: MonthlySummary;
  monthTransactions: Transaction[];
  existingRuleIdsInMonth: Set<string>;
  hideValues: boolean;
  onReconcileTodayBalance: (targetTodayBalance: number) => void;
  onTogglePaid: (txId: string) => void;
  onPayRecurringBill: (bill: RecurringBill) => void;
  onOpenQuickAdd: (kind: 'expense' | 'income') => void;
  onGoToInvestSimulator: () => void;
  onGoToBills: () => void;
  onGoToVariableExpenses: () => void;
}

export function HomeView({
  state,
  summary,
  monthTransactions,
  existingRuleIdsInMonth,
  hideValues,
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

  const pendingMandatoryTxs = monthTransactions.filter(
    (t) => t.kind === 'expense' && t.isMandatory && !t.isPaid
  );

  // Contas fixas ativas ainda não lançadas no mês aparecem direto aqui prontas para o check!
  const unmaterializedMandatoryBills = state.recurringBills.filter(
    (b) => b.active && b.kind === 'expense' && b.isMandatory && !existingRuleIdsInMonth.has(b.id)
  );

  const hasPendingMandatory =
    pendingMandatoryTxs.length > 0 || unmaterializedMandatoryBills.length > 0;

  const isPositive = summary.availableAfterMandatory > 0;
  const isNegative = summary.availableAfterMandatory < 0;

  const totalBase = Math.max(
    summary.mandatoryTotal + Math.max(summary.availableAfterMandatory, 0),
    1
  );
  const mandatoryPct = Math.min(100, Math.max(0, (summary.mandatoryTotal / totalBase) * 100));
  const freePct = isPositive ? Math.max(0, 100 - mandatoryPct) : 0;

  function openBalanceEditor() {
    setBalanceInput(summary.currentCashBalance.toFixed(2).replace('.', ','));
    setEditingBalance(true);
  }

  function handleSaveBalance(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(balanceInput.replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(val)) {
      onReconcileTodayBalance(val);
    }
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
          <button
            type="button"
            onClick={() => (editingBalance ? setEditingBalance(false) : openBalanceEditor())}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition hover:text-ink"
          >
            <Pencil className="h-3.5 w-3.5 text-mint" />
            Conciliar saldo
          </button>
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
            : 'Depois de pagar todas as obrigatórias'}
        </p>

        {editingBalance && (
          <form
            onSubmit={handleSaveBalance}
            className="mt-3.5 space-y-2 rounded-2xl border border-mint/50 bg-surface p-3"
          >
            <label htmlFor="home-reconcile-balance" className="block text-xs font-medium text-ink-secondary">
              Quanto você tem na conta <strong className="text-ink">hoje</strong>? (R$)
            </label>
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
                type="submit"
                className="h-11 shrink-0 rounded-xl bg-mint px-4 text-xs font-bold text-obsidian"
              >
                Atualizar
              </button>
            </div>
          </form>
        )}
      </section>

      {/* TRILHA PROPORCIONAL: Em conta → Obrigatórias → Sobra */}
      <section className="rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-elevated">
          {mandatoryPct > 0 && (
            <div
              className="h-full rounded-l-full bg-amber-bill transition-all duration-300"
              style={{ width: `${mandatoryPct}%` }}
            />
          )}
          {freePct > 0 && (
            <div
              className="h-full rounded-r-full bg-mint transition-all duration-300"
              style={{ width: `${freePct}%` }}
            />
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-1">
          <button type="button" onClick={openBalanceEditor} className="min-h-[44px] text-left">
            <span className="block text-[11px] font-medium text-ink-secondary">Em conta</span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-ink">
              {formatBRL(summary.currentCashBalance, hideValues)}
            </span>
          </button>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />

          <button type="button" onClick={onGoToBills} className="min-h-[44px] text-left">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
              Obrigatórias
            </span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-ink">
              {formatBRL(summary.mandatoryTotal, hideValues)}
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
      </section>

      {/* AÇÕES PRIMÁRIAS EM PÍLULA (Adaptam ao estado da Sobra) */}
      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenQuickAdd('expense')}
          className="flex h-12 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-sm font-semibold text-ink transition hover:bg-surface-hover active:scale-[0.98]"
        >
          Registrar gasto
        </button>

        {isPositive ? (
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

      {/* PRÓXIMAS OBRIGATÓRIAS (Lançadas + Fixas ativas prontas para check em 1 toque) */}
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

        {!hasPendingMandatory ? (
          <div className="rounded-2xl border border-hairline bg-surface px-4 py-5 text-center">
            <p className="text-xs font-semibold text-ink">
              Todas as contas obrigatórias deste mês estão pagas!
            </p>
            <p className="mt-1 text-[11px] text-ink-secondary">
              {isPositive
                ? 'Toque em "Investir sobra" para simular onde aplicar seu saldo livre.'
                : 'Cadastre novas contas fixas em Movimentos → Contas fixas quando precisar.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
            {pendingMandatoryTxs.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(tx.id)}
                    className="-ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                    aria-label={`Marcar ${tx.title} como pago`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong bg-transparent transition hover:border-mint" />
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-ink">{tx.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
                      Dia {formatShortDate(tx.date).slice(0, 2)}
                    </p>
                  </div>
                </div>
                <span className="font-mono-num shrink-0 text-[15px] font-semibold text-ink">
                  {formatBRL(tx.amount, hideValues)}
                </span>
              </div>
            ))}

            {unmaterializedMandatoryBills.map((bill) => (
              <div key={bill.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onPayRecurringBill(bill)}
                    className="-ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                    aria-label={`Marcar conta fixa ${bill.title} como paga neste mês`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong bg-transparent transition hover:border-mint">
                      <Check className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-ink">{bill.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
                      Dia {String(bill.dayOfMonth).padStart(2, '0')} • Fixa mensal
                    </p>
                  </div>
                </div>
                <span className="font-mono-num shrink-0 text-[15px] font-semibold text-ink">
                  {formatBRL(bill.amount, hideValues)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RESUMO COMPACTO DO MÊS (Ambos clicáveis e consistentes) */}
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
