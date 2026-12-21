'use client';

import { useState } from 'react';
import { CalendarClock, Plus, X } from 'lucide-react';
import { InvestmentItem } from '../types/finance';
import {
  createId,
  formatBRL,
  formatCurrencyMask,
  formatMonthLabel,
  getMonthKey,
  getTodayISO,
  parseBRLInput,
  shiftMonth,
} from '../lib/format';
import { isAnnualBox } from '../lib/health';

const SUGGESTIONS = ['IPVA e licenciamento', 'Revisão e pneus do carro', 'Material escolar', 'Presentes de Natal', 'Seguro do carro'];

function monthsBetween(fromKey: string, toKey: string): number {
  const [fy, fm] = fromKey.split('-').map(Number);
  const [ty, tm] = toKey.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

interface AnnualBoxesProps {
  investments: InvestmentItem[];
  hideValues: boolean;
  estimatedValue: (inv: InvestmentItem) => number;
  onAddInvestment: (item: InvestmentItem) => Promise<boolean>;
}

/** Caixinhas para gastos que vêm uma vez por ano: o valor é dividido pelos meses até o vencimento. */
export function AnnualBoxes({ investments, hideValues, estimatedValue, onAddInvestment }: AnnualBoxesProps) {
  const current = getMonthKey();
  const boxes = investments.filter(isAnnualBox);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueMonth, setDueMonth] = useState(shiftMonth(current, 3));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const monthOptions = Array.from({ length: 12 }, (_, i) => shiftMonth(current, i + 1));
  const amount = parseBRLInput(amountStr);
  const deposits = Math.max(1, monthsBetween(current, dueMonth));
  const monthly = Number.isFinite(amount) && amount > 0 ? Math.ceil(amount / deposits) : 0;
  const totalMonthly = boxes.reduce((s, b) => s + (b.monthlyGoal ?? 0), 0);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Dê um nome para o gasto.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Informe quanto esse gasto custa.');
      return;
    }
    setError(null);
    setSaving(true);
    const ok = await onAddInvestment({
      id: createId('inv'),
      name: name.trim(),
      institution: 'C6 Carbon DI',
      type: 'outro',
      amountInvested: 0,
      currentValue: 0,
      rateLabel: '100% CDI',
      cdiPercentage: 100,
      isTaxFree: false,
      liquidity: 'imediata_d0',
      startDate: getTodayISO(),
      maturityDate: `${dueMonth}-01`,
      targetAmount: amount,
      monthlyGoal: monthly,
      notes: `anual:${dueMonth}`,
    });
    setSaving(false);
    if (ok) {
      setName('');
      setAmountStr('');
      setOpen(false);
    } else {
      setError('Não foi possível criar a caixinha.');
    }
  }

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-mint" />
          <h2 className="text-sm font-bold text-ink">Caixinhas para gastos do ano</h2>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-11 items-center gap-1 rounded-full border border-hairline bg-surface-elevated px-3.5 text-xs font-bold text-ink"
          aria-expanded={open}
        >
          {open ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {open ? 'Fechar' : 'Nova'}
        </button>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
        Gastos que não vêm todo mês, mas sempre aparecem. Guardando um pouco por mês, eles não estouram o
        cartão. Cada caixinha aparece nos cofrinhos do Início com o botão de guardar.
      </p>

      {open && (
        <form onSubmit={handleCreate} className="mt-3 space-y-2.5 rounded-xl border border-hairline bg-obsidian p-3">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setName(s)}
                className="min-h-[44px] rounded-full border border-hairline bg-surface-elevated px-3 text-[11px] font-semibold text-ink-secondary"
              >
                {s}
              </button>
            ))}
          </div>
          <input
            aria-label="Nome do gasto"
            placeholder="Nome (ex: IPVA)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
          />
          <div className="flex gap-2">
            <div className="flex h-11 flex-1 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
              <span className="text-xs text-ink-muted">R$</span>
              <input
                inputMode="numeric"
                aria-label="Valor total do gasto"
                placeholder="0,00"
                value={amountStr}
                onChange={(e) => setAmountStr(formatCurrencyMask(e.target.value))}
                className="font-mono-num w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>
            <select
              aria-label="Mês em que o gasto vence"
              value={dueMonth}
              onChange={(e) => setDueMonth(e.target.value)}
              className="h-11 flex-1 rounded-xl border border-hairline bg-obsidian px-2 text-sm text-ink focus:border-mint focus:outline-none"
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>
          {monthly > 0 && (
            <p className="text-xs text-ink">
              Guardar <strong className="font-mono-num">{formatBRL(monthly, hideValues)}</strong> por mês ({deposits}{' '}
              {deposits === 1 ? 'vez' : 'vezes'} até {formatMonthLabel(dueMonth)}).
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs font-semibold text-coral">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
          >
            Criar caixinha
          </button>
        </form>
      )}

      {boxes.length > 0 && (
        <ul className="mt-3 divide-y divide-hairline">
          {boxes.map((b) => {
            const due = (b.notes ?? '').slice('anual:'.length) || (b.maturityDate ?? '').slice(0, 7);
            const value = estimatedValue(b);
            const target = b.targetAmount ?? 0;
            const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
            return (
              <li key={b.id} className="py-2.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-semibold text-ink">{b.name}</span>
                  <span className="font-mono-num shrink-0 text-xs text-ink-secondary">
                    {formatBRL(value, hideValues)} / {formatBRL(target, hideValues)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div className="h-full rounded-full bg-mint" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-ink-secondary">
                  {due ? `Vence em ${formatMonthLabel(due)} • ` : ''}
                  {formatBRL(b.monthlyGoal ?? 0, hideValues)}/mês
                </p>
              </li>
            );
          })}
          <li className="pt-2.5 text-xs text-ink">
            Total para as caixinhas: <strong className="font-mono-num">{formatBRL(totalMonthly, hideValues)}</strong>/mês
          </li>
        </ul>
      )}
    </div>
  );
}
