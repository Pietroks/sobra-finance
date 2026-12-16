'use client';

import { useState } from 'react';
import { ArrowRight, Check, Pencil } from 'lucide-react';
import { FinanceState, Transaction } from '../types/finance';
import { MonthlySummary } from '../lib/financeMath';
import { formatBRL, formatShortDate } from '../lib/format';

interface HomeViewProps {
  state: FinanceState;
  summary: MonthlySummary;
  monthTransactions: Transaction[];
  onUpdateInitialBalance: (nextBalance: number) => void;
  onTogglePaid: (txId: string) => void;
  onOpenQuickAdd: (kind: 'expense' | 'income') => void;
  onGoToInvestments: () => void;
  onGoToBills: () => void;
}

export function HomeView({
  state,
  summary,
  monthTransactions,
  onUpdateInitialBalance,
  onTogglePaid,
  onOpenQuickAdd,
  onGoToInvestments,
  onGoToBills,
}: HomeViewProps) {
  const [editingBalance, setEditingBalance] = useState(false);
  const [balanceInput, setBalanceInput] = useState(String(state.initialBalance));

  const pendingMandatoryTxs = monthTransactions.filter(
    (t) => t.kind === 'expense' && t.isMandatory && !t.isPaid
  );

  const isPositive = summary.availableAfterMandatory >= 0;

  const totalBase = Math.max(
    summary.mandatoryTotal + Math.max(summary.availableAfterMandatory, 0),
    1
  );
  const mandatoryPct = Math.min(100, Math.max(0, (summary.mandatoryTotal / totalBase) * 100));
  const freePct = isPositive ? Math.max(0, 100 - mandatoryPct) : 0;

  function saveBalance() {
    const val = Number(balanceInput.replace(',', '.'));
    if (Number.isFinite(val)) {
      onUpdateInitialBalance(val);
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
            onClick={() => {
              setBalanceInput(String(state.initialBalance));
              setEditingBalance((v) => !v);
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink-secondary transition hover:text-ink"
          >
            <Pencil className="h-3.5 w-3.5 text-mint" />
            Saldo em conta
          </button>
        </div>

        <h1
          className={`font-mono-num mt-1.5 text-[40px] font-bold leading-none tracking-tight sm:text-[44px] ${
            isPositive ? 'text-mint' : 'text-coral'
          }`}
        >
          {formatBRL(summary.availableAfterMandatory)}
        </h1>

        <p className="mt-2.5 text-[13px] text-ink-secondary">
          {isPositive
            ? 'Depois de pagar todas as obrigatórias'
            : 'Falta cobrir obrigações pendentes deste mês'}
        </p>

        {editingBalance && (
          <div className="mt-3.5 flex items-center gap-2 rounded-2xl border border-mint/50 bg-surface p-2">
            <input
              type="text"
              inputMode="decimal"
              aria-label="Saldo base em conta (R$)"
              value={balanceInput}
              onChange={(e) => setBalanceInput(e.target.value)}
              placeholder="Saldo atual na conta (R$)"
              className="font-mono-num h-11 w-full bg-transparent px-3 text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={saveBalance}
              className="h-11 shrink-0 rounded-xl bg-mint px-4 text-xs font-bold text-obsidian"
            >
              Salvar
            </button>
          </div>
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
          <button
            type="button"
            onClick={() => {
              setBalanceInput(String(state.initialBalance));
              setEditingBalance(true);
            }}
            className="min-h-[44px] text-left"
          >
            <span className="block text-[11px] font-medium text-ink-secondary">Em conta</span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-ink">
              {formatBRL(summary.currentCashBalance)}
            </span>
          </button>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />

          <div className="text-left">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-bill" />
              Obrigatórias
            </span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-ink">
              {formatBRL(summary.mandatoryTotal)}
            </span>
          </div>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />

          <div className="text-right">
            <span className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-ink-secondary">
              <span
                className={`h-1.5 w-1.5 rounded-full ${isPositive ? 'bg-mint' : 'bg-coral'}`}
              />
              Sobra
            </span>
            <span
              className={`font-mono-num mt-0.5 block text-[13px] font-bold ${
                isPositive ? 'text-mint' : 'text-coral'
              }`}
            >
              {formatBRL(summary.availableAfterMandatory)}
            </span>
          </div>
        </div>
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
        <button
          type="button"
          onClick={onGoToInvestments}
          className="flex h-12 items-center justify-center rounded-full bg-mint text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.98]"
        >
          Investir sobra
        </button>
      </section>

      {/* PRÓXIMAS OBRIGATÓRIAS */}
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
            Ver fixas
          </button>
        </div>

        {pendingMandatoryTxs.length === 0 ? (
          <div className="rounded-2xl border border-hairline bg-surface px-4 py-5 text-center">
            <p className="text-xs font-semibold text-ink">
              Nenhuma obrigatória pendente lançada neste mês
            </p>
            {summary.mandatoryPending > 0 ? (
              <p className="mt-1 text-[11px] text-ink-secondary">
                {formatBRL(summary.mandatoryPending)} previstos nas suas contas fixas já foram
                descontados da sobra.
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-ink-secondary">
                Tudo em dia — toque em &ldquo;Investir sobra&rdquo; para simular onde aplicar.
              </p>
            )}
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
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        tx.isPaid
                          ? 'border-mint bg-mint text-obsidian'
                          : 'border-hairline-strong bg-transparent'
                      }`}
                    >
                      {tx.isPaid && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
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
                  {formatBRL(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RESUMO COMPACTO DO MÊS */}
      <section className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-hairline bg-surface px-4 py-3">
          <span className="text-[11px] font-medium text-ink-secondary">Gastos livres no mês</span>
          <p className="font-mono-num mt-1 text-base font-bold text-ink">
            {formatBRL(summary.variableTotal)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('income')}
          className="min-h-[44px] rounded-2xl border border-hairline bg-surface px-4 py-3 text-left transition hover:bg-surface-elevated"
        >
          <span className="text-[11px] font-medium text-ink-secondary">Entradas no mês</span>
          <p className="font-mono-num mt-1 text-base font-bold text-mint">
            +{formatBRL(summary.incomeReceived + summary.incomePending)}
          </p>
        </button>
      </section>
    </div>
  );
}
