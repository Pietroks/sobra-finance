'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { ExpenseCategory, FinanceState, Transaction } from '../types/finance';
import { computeMonthlySummary } from '../lib/financeMath';
import { CATEGORY_META, formatBRL, formatMonthLabel, getMonthKey, getTodayISO, shiftMonth } from '../lib/format';
import { computeMonthClosing, isGoalInvestment } from '../lib/health';

function isFree(t: Transaction): boolean {
  return (
    t.kind === 'expense' &&
    t.isPaid &&
    !t.isMandatory &&
    t.category !== 'investimento' &&
    !t.notes?.startsWith('cofrinho:')
  );
}

function spendingByCategory(txs: Transaction[], monthKey: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (t.monthKey !== monthKey || !t.isPaid || t.kind !== 'expense') continue;
    if (t.category === 'investimento' || t.notes?.startsWith('cofrinho:')) continue;
    map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
  }
  return map;
}

const label = (c: string) => CATEGORY_META[c as ExpenseCategory]?.label ?? c;

export function MonthlyReport() {
  const router = useRouter();
  const params = useSearchParams();
  const today = getTodayISO();
  const defaultMonth =
    Number(today.slice(8, 10)) <= 10 ? shiftMonth(getMonthKey(), -1) : getMonthKey();
  const monthKey = /^\d{4}-\d{2}$/.test(params.get('mes') ?? '') ? (params.get('mes') as string) : defaultMonth;
  const prevKey = shiftMonth(monthKey, -1);

  const [state, setState] = useState<FinanceState | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'auth' | 'error'>('loading');

  useEffect(() => {
    fetch('/api/finance', { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 401) return setStatus('auth');
        if (!r.ok) return setStatus('error');
        setState(await r.json());
        setStatus('ok');
      })
      .catch(() => setStatus('error'));
  }, []);

  const data = useMemo(() => {
    if (!state) return null;
    const closing = computeMonthClosing(state.transactions, monthKey);
    const prevClosing = computeMonthClosing(state.transactions, prevKey);
    const summary = computeMonthlySummary(state, monthKey);
    const cats = spendingByCategory(state.transactions, monthKey);
    const prevCats = spendingByCategory(state.transactions, prevKey);
    const allCats = [...new Set([...cats.keys(), ...prevCats.keys()])]
      .map((c) => ({ category: c, value: cats.get(c) ?? 0, prev: prevCats.get(c) ?? 0 }))
      .sort((a, b) => b.value - a.value);
    const freeSpent = state.transactions
      .filter((t) => t.monthKey === monthKey && isFree(t))
      .reduce((s, t) => s + t.amount, 0);
    const mandatoryPlanned = summary.mandatoryTotal;
    const mandatoryPaid = summary.mandatoryPaid;
    const goals = state.investments.filter(isGoalInvestment);
    const biggest = state.transactions
      .filter((t) => t.monthKey === monthKey && isFree(t))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
    return { closing, prevClosing, cats: allCats, freeSpent, mandatoryPlanned, mandatoryPaid, goals, biggest };
  }, [state, monthKey, prevKey]);

  function go(delta: number) {
    router.replace(`/relatorio?mes=${shiftMonth(monthKey, delta)}`);
  }

  if (status === 'loading') return <p className="p-6 text-sm text-ink-secondary">Carregando relatório...</p>;
  if (status === 'auth')
    return (
      <p className="p-6 text-sm text-ink">
        Entre no Sobra para ver o relatório. <a className="font-bold text-mint underline" href="/">Abrir o Sobra</a>
      </p>
    );
  if (status === 'error' || !state || !data)
    return <p className="p-6 text-sm text-coral">Não foi possível carregar o relatório. Tente de novo.</p>;

  const { closing, prevClosing, cats, freeSpent, mandatoryPlanned, mandatoryPaid, goals, biggest } = data;
  const budget = state.variableBudget ?? 0;
  const maxCat = Math.max(1, ...cats.map((c) => Math.max(c.value, c.prev)));
  const net = closing.income - closing.spent - closing.saved;
  const pctChange = (now: number, before: number) =>
    before > 0 ? Math.round(((now - before) / before) * 100) : null;

  // Dica principal do mês, baseada nos números
  const tips: string[] = [];
  if (budget > 0 && freeSpent > budget)
    tips.push(`O dia a dia passou do teto em ${formatBRL(freeSpent - budget)}. No próximo mês, acompanhe o "quanto dá por dia" no Início.`);
  const top = cats[0];
  const topChange = top ? pctChange(top.value, top.prev) : null;
  if (top && topChange !== null && topChange >= 15)
    tips.push(`${label(top.category)} subiu ${topChange}% em relação a ${formatMonthLabel(prevKey)}. Vale planejar essa categoria.`);
  if (closing.saved <= 0 && closing.income > 0)
    tips.push('Nada foi guardado neste mês. Tente separar uma parte no dia do salário (pague-se primeiro).');
  if (mandatoryPlanned - mandatoryPaid > 0.01)
    tips.push(`Ficaram ${formatBRL(mandatoryPlanned - mandatoryPaid)} em contas obrigatórias sem marcar como pagas.`);
  if (tips.length === 0) tips.push('Mês dentro do planejado. Mantenha o teto e continue guardando no início do mês.');

  return (
    <main className="report mx-auto max-w-xl space-y-4 bg-obsidian p-4 pb-16 text-ink">
      <div className="no-print flex items-center justify-between gap-2">
        <a href="/" className="flex h-11 items-center gap-1 rounded-full border border-hairline px-3.5 text-xs font-bold">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-11 items-center gap-1.5 rounded-full bg-mint px-4 text-xs font-bold text-obsidian"
        >
          <Printer className="h-4 w-4" /> Baixar PDF
        </button>
      </div>

      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => go(-1)} aria-label="Mês anterior" className="no-print flex h-11 w-11 items-center justify-center rounded-full border border-hairline">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-[11px] uppercase tracking-[0.09em] text-ink-secondary">Relatório do mês</p>
          <h1 className="text-xl font-bold">{formatMonthLabel(monthKey)}</h1>
        </div>
        <button type="button" onClick={() => go(1)} aria-label="Próximo mês" className="no-print flex h-11 w-11 items-center justify-center rounded-full border border-hairline">
          <ChevronRight className="h-4 w-4" />
        </button>
      </header>

      {/* RESUMO */}
      <section className="grid grid-cols-2 gap-2.5">
        {[
          { k: 'Entrou', v: closing.income, p: prevClosing.income, cls: 'text-mint' },
          { k: 'Gastou', v: closing.spent, p: prevClosing.spent, cls: 'text-coral' },
          { k: 'Guardou', v: closing.saved, p: prevClosing.saved, cls: 'text-amber-bill' },
          { k: 'Sobrou depois de guardar', v: net, p: prevClosing.income - prevClosing.spent - prevClosing.saved, cls: net >= 0 ? 'text-mint' : 'text-coral' },
        ].map((c) => {
          const ch = pctChange(c.v, c.p);
          return (
            <div key={c.k} className="rounded-2xl border border-hairline bg-surface p-3">
              <p className="text-[11px] text-ink-secondary">{c.k}</p>
              <p className={`font-mono-num text-lg font-bold ${c.cls}`}>{formatBRL(c.v)}</p>
              {ch !== null && (
                <p className="text-[10px] text-ink-muted">
                  {ch >= 0 ? '+' : ''}
                  {ch}% vs {formatMonthLabel(prevKey)}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {/* PLANEJADO x REAL */}
      <section className="rounded-2xl border border-hairline bg-surface p-4">
        <h2 className="text-sm font-bold">Planejado × real</h2>
        <ul className="mt-2 space-y-2 text-xs">
          <li className="flex justify-between">
            <span className="text-ink-secondary">Contas obrigatórias (pagas / previstas)</span>
            <span className="font-mono-num">
              {formatBRL(mandatoryPaid)} / {formatBRL(mandatoryPlanned)}
            </span>
          </li>
          <li className="flex justify-between">
            <span className="text-ink-secondary">Dia a dia {budget > 0 ? '(gasto / teto)' : '(gasto)'}</span>
            <span className={`font-mono-num ${budget > 0 && freeSpent > budget ? 'text-coral' : ''}`}>
              {formatBRL(freeSpent)}
              {budget > 0 ? ` / ${formatBRL(budget)}` : ''}
            </span>
          </li>
        </ul>
        {budget > 0 && (
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className={`h-full rounded-full ${freeSpent > budget ? 'bg-coral' : freeSpent > budget * 0.75 ? 'bg-amber-bill' : 'bg-mint'}`}
              style={{ width: `${Math.min(100, (freeSpent / budget) * 100)}%` }}
            />
          </div>
        )}
      </section>

      {/* CATEGORIAS */}
      <section className="rounded-2xl border border-hairline bg-surface p-4">
        <h2 className="text-sm font-bold">Gastos por categoria</h2>
        <p className="text-[11px] text-ink-secondary">
          Barra cheia: {formatMonthLabel(monthKey)} • barra clara: {formatMonthLabel(prevKey)}
        </p>
        {cats.length === 0 ? (
          <p className="mt-2 text-xs text-ink-secondary">Nenhum gasto pago neste mês.</p>
        ) : (
          <ul className="mt-2.5 space-y-2.5">
            {cats.map((c) => {
              const ch = pctChange(c.value, c.prev);
              return (
                <li key={c.category}>
                  <div className="flex justify-between text-xs">
                    <span>{label(c.category)}</span>
                    <span className="font-mono-num">
                      {formatBRL(c.value)}
                      {ch !== null && (
                        <span className={`ml-1.5 text-[10px] ${ch > 0 ? 'text-coral' : 'text-mint'}`}>
                          {ch > 0 ? '+' : ''}
                          {ch}%
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated">
                    <div className="h-full rounded-full bg-mint" style={{ width: `${(c.value / maxCat) * 100}%` }} />
                  </div>
                  <div className="mt-0.5 h-1 w-full rounded-full bg-surface-elevated">
                    <div className="h-full rounded-full bg-ink-muted/50" style={{ width: `${(c.prev / maxCat) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* MAIORES GASTOS */}
      {biggest.length > 0 && (
        <section className="rounded-2xl border border-hairline bg-surface p-4">
          <h2 className="text-sm font-bold">Maiores gastos do dia a dia</h2>
          <ul className="mt-2 space-y-1.5 text-xs">
            {biggest.map((t) => (
              <li key={t.id} className="flex justify-between gap-3">
                <span className="truncate">
                  {t.title} <span className="text-ink-muted">• {t.date.slice(8, 10)}/{t.date.slice(5, 7)}</span>
                </span>
                <span className="font-mono-num shrink-0">{formatBRL(t.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* METAS */}
      {goals.length > 0 && (
        <section className="rounded-2xl border border-hairline bg-surface p-4">
          <h2 className="text-sm font-bold">Metas e caixinhas (hoje)</h2>
          <ul className="mt-2 space-y-2 text-xs">
            {goals.map((g) => {
              const pct = g.targetAmount ? Math.min(100, Math.round((g.currentValue / g.targetAmount) * 100)) : 0;
              return (
                <li key={g.id}>
                  <div className="flex justify-between">
                    <span>{g.name}</span>
                    <span className="font-mono-num">
                      {formatBRL(g.currentValue)} / {formatBRL(g.targetAmount ?? 0)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated">
                    <div className="h-full rounded-full bg-mint" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* DICA */}
      <section className="rounded-2xl border border-mint/40 bg-mint/10 p-4">
        <h2 className="text-sm font-bold">Para o próximo mês</h2>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed">
          {tips.slice(0, 3).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <p className="text-center text-[10px] text-ink-muted">
        Gerado pelo Sobra em {today.slice(8, 10)}/{today.slice(5, 7)}/{today.slice(0, 4)}. Valores do que foi lançado no app.
      </p>
    </main>
  );
}
