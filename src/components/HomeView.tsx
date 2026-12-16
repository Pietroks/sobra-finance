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

  // Proportional bar: Obrigatórias vs Sobra Livre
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
      {/* HERO FOCAL: Sobra Livre do Mês (direto no canvas obsidiana) */}
      <section className="pt-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A94A6]">
            Sobra livre do mês
          </span>
          <button
            type="button"
            onClick={() => {
              setBalanceInput(String(state.initialBalance));
              setEditingBalance((v) => !v);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#1F2430] bg-[#0D0F14] px-3 text-[11px] font-semibold text-[#8A94A6] transition hover:text-[#F8FAFC]"
          >
            <Pencil className="h-3 w-3 text-[#2CE5A7]" />
            Saldo em conta
          </button>
        </div>

        <div
          className={`font-mono-num mt-2 text-[40px] font-bold leading-none tracking-tight sm:text-[44px] ${
            isPositive ? 'text-[#2CE5A7]' : 'text-[#F26D6D]'
          }`}
        >
          {formatBRL(summary.availableAfterMandatory)}
        </div>

        <p className="mt-2.5 text-[13px] text-[#8A94A6]">
          {isPositive
            ? 'Depois de pagar todas as obrigatórias'
            : 'Falta cobrir obrigações pendentes deste mês'}
        </p>

        {editingBalance && (
          <div className="mt-3.5 flex items-center gap-2 rounded-2xl border border-[#2CE5A7]/50 bg-[#0D0F14] p-2">
            <input
              type="text"
              inputMode="decimal"
              value={balanceInput}
              onChange={(e) => setBalanceInput(e.target.value)}
              placeholder="Saldo atual na conta (R$)"
              className="font-mono-num h-10 w-full bg-transparent px-3 text-sm font-bold text-[#F8FAFC] placeholder:text-[#5B6475] focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={saveBalance}
              className="h-10 shrink-0 rounded-xl bg-[#2CE5A7] px-4 text-xs font-bold text-[#060709]"
            >
              Salvar
            </button>
          </div>
        )}
      </section>

      {/* TRILHA PROPORCIONAL: Em conta → Obrigatórias → Sobra */}
      <section className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-4">
        {/* Barra 2 segmentos */}
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-[#14171F]">
          {mandatoryPct > 0 && (
            <div
              className="h-full rounded-l-full bg-[#F5B942] transition-all duration-300"
              style={{ width: `${mandatoryPct}%` }}
            />
          )}
          {freePct > 0 && (
            <div
              className="h-full rounded-r-full bg-[#2CE5A7] transition-all duration-300"
              style={{ width: `${freePct}%` }}
            />
          )}
        </div>

        {/* Equação visual 3 colunas */}
        <div className="mt-4 flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => {
              setBalanceInput(String(state.initialBalance));
              setEditingBalance(true);
            }}
            className="text-left"
          >
            <span className="block text-[11px] font-medium text-[#8A94A6]">Em conta</span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-[#F8FAFC]">
              {formatBRL(summary.currentCashBalance)}
            </span>
          </button>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5B6475]" aria-hidden="true" />

          <div className="text-left">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#8A94A6]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F5B942]" />
              Obrigatórias
            </span>
            <span className="font-mono-num mt-0.5 block text-[13px] font-bold text-[#F8FAFC]">
              {formatBRL(summary.mandatoryTotal)}
            </span>
          </div>

          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#5B6475]" aria-hidden="true" />

          <div className="text-right">
            <span className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-[#8A94A6]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isPositive ? 'bg-[#2CE5A7]' : 'bg-[#F26D6D]'
                }`}
              />
              Sobra
            </span>
            <span
              className={`font-mono-num mt-0.5 block text-[13px] font-bold ${
                isPositive ? 'text-[#2CE5A7]' : 'text-[#F26D6D]'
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
          className="flex h-12 items-center justify-center rounded-full border border-[#1F2430] bg-[#14171F] text-sm font-semibold text-[#F8FAFC] transition hover:bg-[#1B202B] active:scale-[0.98]"
        >
          Registrar gasto
        </button>
        <button
          type="button"
          onClick={onGoToInvestments}
          className="flex h-12 items-center justify-center rounded-full bg-[#2CE5A7] text-sm font-bold text-[#060709] transition hover:brightness-105 active:scale-[0.98]"
        >
          Investir sobra
        </button>
      </section>

      {/* PRÓXIMAS OBRIGATÓRIAS */}
      <section>
        <div className="mb-2.5 flex items-center justify-between px-0.5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A94A6]">
            Próximas obrigatórias
          </h2>
          <button
            type="button"
            onClick={onGoToBills}
            className="text-xs font-semibold text-[#2CE5A7] hover:underline"
          >
            Ver fixas
          </button>
        </div>

        {pendingMandatoryTxs.length === 0 ? (
          <div className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] px-4 py-5 text-center">
            <p className="text-xs font-semibold text-[#F8FAFC]">
              Nenhuma obrigatória pendente lançada neste mês
            </p>
            {summary.mandatoryPending > 0 ? (
              <p className="mt-1 text-[11px] text-[#8A94A6]">
                {formatBRL(summary.mandatoryPending)} previstos nas suas contas fixas já foram descontados da sobra.
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-[#8A94A6]">
                Tudo em dia — toque em &ldquo;Investir sobra&rdquo; para simular onde aplicar.
              </p>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#1F2430] overflow-hidden rounded-2xl border border-[#1F2430] bg-[#0D0F14]">
            {pendingMandatoryTxs.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-3.5 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(tx.id)}
                    className="flex h-11 w-11 -ml-1.5 shrink-0 items-center justify-center rounded-full transition hover:bg-[#14171F]"
                    aria-label={`Marcar ${tx.title} como pago`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        tx.isPaid
                          ? 'border-[#2CE5A7] bg-[#2CE5A7] text-[#060709]'
                          : 'border-[#333B4D] bg-transparent'
                      }`}
                    >
                      {tx.isPaid && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-[#F8FAFC]">{tx.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#8A94A6]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F5B942]" />
                      Dia {formatShortDate(tx.date).slice(0, 2)}
                    </p>
                  </div>
                </div>
                <span className="font-mono-num shrink-0 text-[15px] font-semibold text-[#F8FAFC]">
                  {formatBRL(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RESUMO COMPACTO DO MÊS (Gastos livres + Entradas) */}
      <section className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] px-4 py-3">
          <span className="text-[11px] font-medium text-[#8A94A6]">Gastos livres no mês</span>
          <p className="font-mono-num mt-1 text-base font-bold text-[#F8FAFC]">
            {formatBRL(summary.variableTotal)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('income')}
          className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] px-4 py-3 text-left transition hover:bg-[#14171F]"
        >
          <span className="text-[11px] font-medium text-[#8A94A6]">Entradas no mês</span>
          <p className="font-mono-num mt-1 text-base font-bold text-[#2CE5A7]">
            +{formatBRL(summary.incomeReceived + summary.incomePending)}
          </p>
        </button>
      </section>
    </div>
  );
}
