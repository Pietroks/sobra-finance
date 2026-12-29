'use client';

import { useState } from 'react';
import { Wallet } from 'lucide-react';
import { MonthlySummary, VariableSpendingEstimate } from '../lib/financeMath';
import { formatBRL, formatCurrencyMask, getTodayISO, numberToCurrencyMask, parseBRLInput } from '../lib/format';

interface BudgetCardProps {
  budget: number | null | undefined;
  summary: MonthlySummary;
  variableSpending: VariableSpendingEstimate;
  hideValues: boolean;
  onSaveBudget: (value: number | null) => Promise<boolean>;
}

function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Teto mensal para os gastos do dia a dia (mercado, lanche, lazer...). */
export function BudgetCard({ budget, summary, variableSpending, hideValues, onSaveBudget }: BudgetCardProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = getTodayISO();
  const daysLeft = daysInMonth(summary.monthKey) - Number(today.slice(8, 10)) + 1;
  const spent = summary.variablePaid;
  const hasBudget = Boolean(budget && budget > 0);
  const teto = budget ?? 0;
  const pct = hasBudget ? Math.round((spent / teto) * 100) : 0;
  const remaining = teto - spent;
  const perDay = hasBudget ? Math.max(0, remaining) / Math.max(daysLeft, 1) : 0;
  const suggestion =
    variableSpending.source !== 'budget' && variableSpending.monthly > 0
      ? Math.round(variableSpending.monthly / 10) * 10
      : 450;

  const tone = pct >= 100 ? 'coral' : pct >= 75 ? 'amber' : 'mint';
  const barClass = tone === 'coral' ? 'bg-coral' : tone === 'amber' ? 'bg-amber-bill' : 'bg-mint';

  function startEdit() {
    setError(null);
    setValue(numberToCurrencyMask(hasBudget ? teto : suggestion));
    setEditing(true);
  }

  async function save(next: number | null) {
    if (next !== null && (!Number.isFinite(next) || next <= 0)) {
      setError('Informe um valor maior que zero.');
      return;
    }
    setSaving(true);
    const ok = await onSaveBudget(next);
    setSaving(false);
    if (ok) setEditing(false);
  }

  return (
    <section className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-mint" />
          <h2 className="text-sm font-bold text-ink">Gastos do dia a dia</h2>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            className="flex h-11 items-center rounded-full border border-hairline bg-surface-elevated px-3.5 text-xs font-bold text-ink"
          >
            {hasBudget ? 'Mudar teto' : 'Definir teto'}
          </button>
        )}
      </div>

      {hasBudget && !editing && (
        <>
          <div className="mt-2 flex items-baseline justify-between text-xs">
            <span className="text-ink-secondary">
              Gastei <strong className="font-mono-num text-ink">{formatBRL(spent, hideValues)}</strong> de{' '}
              <span className="font-mono-num">{formatBRL(teto, hideValues)}</span>
            </span>
            <span className={`font-mono-num font-bold ${tone === 'coral' ? 'text-coral' : tone === 'amber' ? 'text-amber-bill' : 'text-mint'}`}>
              {pct}%
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div className={`h-full rounded-full ${barClass}`} style={{ width: `${Math.min(100, pct)}%` }} />
          </div>
          <p className="mt-2 text-xs text-ink">
            {remaining > 0 ? (
              <>
                Ainda dá{' '}
                <strong className="font-mono-num">{formatBRL(perDay, hideValues)}</strong>{' '}
                {daysLeft === 1 ? 'hoje' : `por dia nos ${daysLeft} dias que faltam`} (
                {formatBRL(remaining, hideValues)} no total).
              </>
            ) : (
              <span className="font-semibold text-coral">
                Teto estourado em {formatBRL(-remaining, hideValues)}. O que passar sai da sobra do mês.
              </span>
            )}
          </p>
          {pct >= 75 && pct < 100 && (
            <p className="mt-1 text-[11px] font-semibold text-amber-bill">
              Atenção: você já usou {pct}% do teto do mês.
            </p>
          )}
        </>
      )}

      {!hasBudget && !editing && (
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Defina quanto quer gastar por mês com mercado, lanche e lazer. O app mostra quanto ainda dá por dia
          e usa o teto na previsão dos próximos meses. Sugestão pelo seu ritmo:{' '}
          <strong className="font-mono-num text-ink">{formatBRL(suggestion, hideValues)}</strong>.
        </p>
      )}

      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(parseBRLInput(value));
          }}
          className="mt-2.5 space-y-2"
        >
          <div className="flex gap-2">
            <div className="flex h-11 flex-1 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
              <span className="text-xs text-ink-muted">R$</span>
              <input
                inputMode="numeric"
                aria-label="Teto mensal de gastos do dia a dia"
                value={value}
                onChange={(e) => setValue(formatCurrencyMask(e.target.value))}
                className="font-mono-num w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 shrink-0 rounded-full bg-mint px-4 text-xs font-bold text-obsidian disabled:opacity-60"
            >
              Salvar
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-11 flex-1 rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink-secondary"
            >
              Cancelar
            </button>
            {hasBudget && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(null)}
                className="h-11 flex-1 rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink-secondary disabled:opacity-60"
              >
                Remover teto
              </button>
            )}
          </div>
          {error && (
            <p role="alert" className="text-xs font-semibold text-coral">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
