'use client';

import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Edit3,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { FinanceState, Transaction } from '../types/finance';
import { MonthlySummary } from '../lib/financeMath';
import { CATEGORY_META, formatBRL, formatShortDate } from '../lib/format';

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
  const totalInvested = state.investments.reduce((sum, i) => sum + i.currentValue, 0);

  const isHealthy = summary.availableAfterMandatory >= 0;

  function saveBalance() {
    const val = Number(balanceInput.replace(',', '.'));
    if (Number.isFinite(val)) {
      onUpdateInitialBalance(val);
    }
    setEditingBalance(false);
  }

  return (
    <div className="space-y-4 pb-28">
      {/* HERO: Disponível Livre após Contas Obrigatórias */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-[#0f2421] via-[#0e1726] to-[#0c1220] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              Disponível real do mês
            </span>
            <p className="mt-2 text-xs text-slate-400">
              Quanto sobra depois de pagar todas as contas obrigatórias
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBalanceInput(String(state.initialBalance));
              setEditingBalance(true);
            }}
            className="flex items-center gap-1 rounded-xl bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 ring-1 ring-slate-700 hover:bg-slate-700"
          >
            <Edit3 className="h-3.5 w-3.5 text-emerald-400" />
            Saldo base
          </button>
        </div>

        <div
          className={`font-mono-num mt-3 text-4xl font-extrabold tracking-tight ${
            isHealthy ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {formatBRL(summary.availableAfterMandatory)}
        </div>

        {editingBalance && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-slate-950/80 p-2.5 ring-1 ring-emerald-500/40">
            <input
              type="text"
              inputMode="decimal"
              value={balanceInput}
              onChange={(e) => setBalanceInput(e.target.value)}
              placeholder="Saldo em conta"
              className="font-mono-num w-full bg-transparent px-2 text-sm font-bold text-white focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={saveBalance}
              className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              Salvar
            </button>
          </div>
        )}

        {/* Mini Resumo da Conta */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-4">
          <div>
            <p className="text-[11px] text-slate-400">Em conta hoje</p>
            <p className="font-mono-num mt-0.5 text-sm font-bold text-white">
              {formatBRL(summary.currentCashBalance)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Falta pagar (obrig.)</p>
            <p className="font-mono-num mt-0.5 text-sm font-bold text-amber-300">
              {formatBRL(summary.mandatoryPending)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Gastos livres</p>
            <p className="font-mono-num mt-0.5 text-sm font-bold text-rose-300">
              {formatBRL(summary.variableTotal)}
            </p>
          </div>
        </div>

        {/* Barra de comprometimento */}
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="text-slate-400">Comprometido com obrigatórias</span>
            <span className="font-mono-num font-semibold text-slate-200">
              {summary.commitmentRatio.toFixed(0)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className={`h-full rounded-full transition-all ${
                summary.commitmentRatio > 75 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, summary.commitmentRatio)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Ações Rápidas */}
      <section className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onOpenQuickAdd('expense')}
          className="flex items-center justify-center gap-2 rounded-2xl bg-rose-500/15 py-3.5 text-sm font-bold text-rose-200 ring-1 ring-rose-500/30 transition active:scale-[0.98]"
        >
          <ArrowUpRight className="h-4 w-4 text-rose-400" />
          Registrar Gasto
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('income')}
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 py-3.5 text-sm font-bold text-emerald-200 ring-1 ring-emerald-500/30 transition active:scale-[0.98]"
        >
          <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
          Adicionar Entrada
        </button>
      </section>

      {/* Contas Obrigatórias Pendentes */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#101726] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">Obrigatórias a pagar</h2>
          </div>
          <button
            type="button"
            onClick={onGoToBills}
            className="text-xs font-semibold text-emerald-400 hover:underline"
          >
            Gerenciar fixas
          </button>
        </div>

        {pendingMandatoryTxs.length === 0 ? (
          <div className="rounded-2xl bg-slate-900/70 p-4 text-center">
            <p className="text-xs font-medium text-emerald-300">
              Nenhuma conta obrigatória pendente neste mês!
            </p>
            {summary.mandatoryPending > 0 && (
              <p className="mt-1 text-[11px] text-slate-400">
                Você ainda tem {formatBRL(summary.mandatoryPending)} em recorrências previstas na aba Fixas.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {pendingMandatoryTxs.map((tx) => {
              const cat = CATEGORY_META[tx.category];
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-2xl bg-slate-900/80 px-3.5 py-3 ring-1 ring-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onTogglePaid(tx.id)}
                      className="text-slate-400 transition hover:text-emerald-400"
                      aria-label="Marcar como pago"
                    >
                      {tx.isPaid ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div>
                      <p className="text-sm font-semibold text-white">{tx.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {cat.label} • Venc. {formatShortDate(tx.date)}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-amber-300">
                    {formatBRL(tx.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Card Inteligente de Investimentos */}
      <section
        onClick={onGoToInvestments}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onGoToInvestments()}
        className="cursor-pointer rounded-3xl border border-sky-500/25 bg-gradient-to-r from-[#0e1b2d] to-[#11192c] p-4 transition hover:border-sky-400/50"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Total Investido</p>
              <p className="font-mono-num text-lg font-bold text-white">
                {formatBRL(totalInvested)}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300">
            <Sparkles className="h-3.5 w-3.5" />
            Sugestões
          </span>
        </div>

        {summary.suggestedMonthlyInvestment > 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-slate-300">
            Pela sua folga atual, você pode investir cerca de{' '}
            <strong className="font-mono-num text-emerald-300">
              {formatBRL(summary.suggestedMonthlyInvestment)}
            </strong>{' '}
            este mês em opções com <strong>liquidez diária</strong> (sem prender seu dinheiro).
          </p>
        ) : (
          <p className="mt-3 text-xs text-slate-400">
            Toque para acompanhar sua carteira e simular investimentos líquidos com taxas reais do Banco Central.
          </p>
        )}
      </section>
    </div>
  );
}
