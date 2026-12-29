'use client';

import { useState } from 'react';
import { Landmark } from 'lucide-react';
import { InvestmentItem } from '../types/finance';
import { formatBRL, formatCurrencyMask, getTodayISO, numberToCurrencyMask, parseBRLInput } from '../lib/format';

interface BankCheckCardProps {
  accountLabel: string;
  currentBalance: number;
  investments: InvestmentItem[];
  estimatedValue: (inv: InvestmentItem) => number;
  lastBankCheckAt: string | null | undefined;
  hideValues: boolean;
  onReconcileTodayBalance: (value: number) => void;
  onUpdateInvestment: (id: string, patch: Partial<InvestmentItem>) => Promise<boolean>;
  onMarkChecked: () => Promise<boolean>;
}

/** Conferência rápida: o usuário copia do app do banco o saldo da conta e o valor líquido de cada investimento. */
export function BankCheckCard({
  accountLabel,
  currentBalance,
  investments,
  estimatedValue,
  lastBankCheckAt,
  hideValues,
  onReconcileTodayBalance,
  onUpdateInvestment,
  onMarkChecked,
}: BankCheckCardProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = lastBankCheckAt
    ? Math.floor((Date.now() - new Date(lastBankCheckAt).getTime()) / (24 * 60 * 60 * 1000))
    : null;
  const due = days === null || days >= 7;
  const items = investments.filter((i) => i.currentValue > 0 || estimatedValue(i) > 0);

  function start() {
    const init: Record<string, string> = { conta: numberToCurrencyMask(currentBalance) };
    for (const i of items) init[i.id] = numberToCurrencyMask(estimatedValue(i));
    setValues(init);
    setError(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const conta = parseBRLInput(values.conta ?? '');
    if (!Number.isFinite(conta)) {
      setError('Confira o saldo da conta.');
      return;
    }
    setSaving(true);
    setError(null);
    if (Math.abs(conta - currentBalance) >= 0.01) onReconcileTodayBalance(conta);
    const today = getTodayISO();
    for (const i of items) {
      const v = parseBRLInput(values[i.id] ?? '');
      if (!Number.isFinite(v) || v < 0) continue;
      if (Math.abs(v - estimatedValue(i)) >= 0.01 || i.startDate !== today) {
        const ok = await onUpdateInvestment(i.id, { currentValue: Number(v.toFixed(2)), startDate: today });
        if (!ok) {
          setError(`Não foi possível salvar ${i.name}.`);
          setSaving(false);
          return;
        }
      }
    }
    await onMarkChecked();
    setSaving(false);
    setOpen(false);
  }

  return (
    <section
      className={`rounded-2xl border p-4 ${due ? 'border-amber-bill/40 bg-amber-bill/5' : 'border-hairline bg-surface'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Landmark className={`h-4 w-4 ${due ? 'text-amber-bill' : 'text-mint'}`} />
          <div>
            <h2 className="text-sm font-bold text-ink">Conferir com o banco</h2>
            <p className="text-[11px] text-ink-secondary">
              {days === null
                ? 'Ainda não conferido'
                : days === 0
                  ? 'Conferido hoje'
                  : `Conferido há ${days} ${days === 1 ? 'dia' : 'dias'}`}
              {due ? ' • vale conferir' : ''}
            </p>
          </div>
        </div>
        {!open && (
          <button
            type="button"
            onClick={start}
            className={`flex h-11 shrink-0 items-center rounded-full px-4 text-xs font-bold ${
              due ? 'bg-amber-bill text-obsidian' : 'border border-hairline bg-surface-elevated text-ink'
            }`}
          >
            Conferir
          </button>
        )}
      </div>

      {open && (
        <form onSubmit={save} className="mt-3 space-y-2.5">
          <p className="text-xs leading-relaxed text-ink-secondary">
            Abra o app do banco e copie os valores de hoje. Nos investimentos, use o{' '}
            <strong className="text-ink">valor líquido para resgate</strong>.
          </p>
          {[{ id: 'conta', label: `Saldo em conta (${accountLabel})` }, ...items.map((i) => ({ id: i.id, label: i.name }))].map(
            (f) => (
              <label key={f.id} className="block">
                <span className="text-[11px] font-semibold text-ink-secondary">{f.label}</span>
                <div className="mt-1 flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                  <span className="text-xs text-ink-muted">R$</span>
                  <input
                    inputMode="numeric"
                    value={values[f.id] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [f.id]: formatCurrencyMask(e.target.value) }))}
                    className="font-mono-num w-full bg-transparent text-sm text-ink focus:outline-none"
                  />
                </div>
              </label>
            )
          )}
          {error && (
            <p role="alert" className="text-xs font-semibold text-coral">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-11 flex-1 rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 flex-1 rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
            >
              Salvar conferência
            </button>
          </div>
          <p className="text-[11px] text-ink-muted">
            Os campos já vêm com o valor atual do app ({formatBRL(currentBalance, hideValues)} em conta). Só mude o
            que estiver diferente.
          </p>
        </form>
      )}
    </section>
  );
}
