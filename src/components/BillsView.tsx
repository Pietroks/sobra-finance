'use client';

import { useState } from 'react';
import { Plus, Trash2, CheckCheck } from 'lucide-react';
import { ExpenseCategory, RecurringBill } from '../types/finance';
import { CATEGORY_META, createId, formatBRL } from '../lib/format';

interface BillsViewProps {
  bills: RecurringBill[];
  monthKey: string;
  existingRuleIdsInMonth: Set<string>;
  onAddBill: (bill: RecurringBill) => void;
  onToggleBillActive: (id: string) => void;
  onDeleteBill: (id: string) => void;
  onMaterializeMonthBills: () => void;
}

const BILL_CATEGORIES: ExpenseCategory[] = [
  'moradia',
  'cartao',
  'contas',
  'assinaturas',
  'educacao',
  'saude',
  'transporte',
  'outros',
];

export function BillsView({
  bills,
  existingRuleIdsInMonth,
  onAddBill,
  onToggleBillActive,
  onDeleteBill,
  onMaterializeMonthBills,
}: BillsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState(10);
  const [category, setCategory] = useState<ExpenseCategory>('contas');

  const activeBills = bills.filter((b) => b.active);
  const totalMonthlyMandatory = activeBills
    .filter((b) => b.kind === 'expense' && b.isMandatory)
    .reduce((sum, b) => sum + b.amount, 0);

  const missingCount = activeBills.filter((b) => !existingRuleIdsInMonth.has(b.id)).length;

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(amountStr.replace(',', '.'));
    if (!title.trim() || !Number.isFinite(amount) || amount <= 0) return;

    onAddBill({
      id: createId('rec'),
      title: title.trim(),
      amount,
      kind: 'expense',
      category,
      dayOfMonth: Math.min(31, Math.max(1, dayOfMonth)),
      isMandatory: true,
      active: true,
    });

    setTitle('');
    setAmountStr('');
    setShowForm(false);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
              Total fixo obrigatório / mês
            </span>
            <p className="font-mono-num mt-1.5 text-3xl font-bold text-amber-bill">
              {formatBRL(totalMonthlyMandatory)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="flex h-11 items-center gap-1 rounded-full bg-mint px-4 text-xs font-bold text-obsidian"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Fixa
          </button>
        </div>

        {missingCount > 0 && (
          <button
            type="button"
            onClick={onMaterializeMonthBills}
            className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-mint/35 bg-mint/10 text-xs font-bold text-mint hover:bg-mint/15"
          >
            <CheckCheck className="h-4 w-4" />
            Lançar {missingCount} conta{missingCount > 1 ? 's' : ''} pendente
            {missingCount > 1 ? 's' : ''} neste mês
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-hairline bg-surface p-4"
        >
          <h3 className="text-sm font-bold text-ink">Nova conta fixa</h3>
          <input
            type="text"
            aria-label="Nome da conta fixa"
            placeholder="Ex: Fatura C6, Aluguel, Internet..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              inputMode="decimal"
              aria-label="Valor mensal (R$)"
              placeholder="Valor mensal (R$)"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              required
              className="font-mono-num h-11 rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
            />
            <div className="flex h-11 items-center gap-2 rounded-xl border border-hairline bg-obsidian px-3">
              <label htmlFor="bill-day" className="text-xs text-ink-secondary">
                Dia:
              </label>
              <input
                id="bill-day"
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Number(e.target.value) || 10)}
                className="font-mono-num w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {BILL_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`h-11 shrink-0 rounded-full px-3.5 text-xs font-semibold ${
                  category === c
                    ? 'bg-ink text-obsidian'
                    : 'border border-hairline bg-surface-elevated text-ink-secondary'
                }`}
              >
                {CATEGORY_META[c].label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian"
          >
            Salvar conta fixa
          </button>
        </form>
      )}

      <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
        {bills.map((bill) => {
          const cat = CATEGORY_META[bill.category];
          const inMonth = existingRuleIdsInMonth.has(bill.id);
          return (
            <div
              key={bill.id}
              className={`flex items-center justify-between gap-2 px-4 py-3 transition ${
                bill.active ? '' : 'opacity-45'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-bill" />
                  <p className="truncate text-sm font-semibold text-ink">{bill.title}</p>
                </div>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  {cat.label} • Dia {bill.dayOfMonth} •{' '}
                  {inMonth ? (
                    <span className="text-mint">No mês atual</span>
                  ) : (
                    <span className="text-amber-bill">Prevista</span>
                  )}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <span className="font-mono-num text-sm font-semibold text-ink">
                  {formatBRL(bill.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleBillActive(bill.id)}
                  className={`h-11 rounded-full px-3 text-[11px] font-bold ${
                    bill.active
                      ? 'border border-mint/30 bg-mint/10 text-mint'
                      : 'border border-hairline bg-surface-elevated text-ink-secondary'
                  }`}
                >
                  {bill.active ? 'Ativa' : 'Pausa'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBill(bill.id)}
                  className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-surface-elevated hover:text-coral"
                  aria-label={`Excluir ${bill.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
