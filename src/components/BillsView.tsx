'use client';

import { useState } from 'react';
import { CalendarClock, Plus, Repeat, Trash2, CheckCheck } from 'lucide-react';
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
    <div className="space-y-4 pb-28">
      <div className="rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#231b11] via-[#121726] to-[#0f1625] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">Contas Fixas & Obrigatórias</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar
          </button>
        </div>

        <p className="mt-2 text-xs text-slate-400">
          Total fixo mensal que já é descontado automaticamente do seu "Livre para Gastar":
        </p>
        <p className="font-mono-num mt-1 text-3xl font-extrabold text-amber-300">
          {formatBRL(totalMonthlyMandatory)}
        </p>

        {missingCount > 0 && (
          <button
            type="button"
            onClick={onMaterializeMonthBills}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/20"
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
          className="space-y-3 rounded-3xl border border-slate-800 bg-[#101726] p-4"
        >
          <h3 className="text-sm font-bold text-white">Nova Conta Recorrente</h3>
          <input
            type="text"
            placeholder="Ex: Fatura C6, Aluguel, Academia, Luz..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              inputMode="decimal"
              placeholder="Valor mensal (R$)"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              required
              className="font-mono-num rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
            <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3">
              <span className="text-xs text-slate-400">Dia:</span>
              <input
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Number(e.target.value) || 10)}
                className="font-mono-num w-full bg-transparent py-2.5 text-sm text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {BILL_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  category === c ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {CATEGORY_META[c].label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-slate-950"
          >
            Salvar Conta Fixa
          </button>
        </form>
      )}

      {/* Lista de contas recorrentes */}
      <div className="space-y-2.5">
        {bills.map((bill) => {
          const cat = CATEGORY_META[bill.category];
          const inMonth = existingRuleIdsInMonth.has(bill.id);
          return (
            <div
              key={bill.id}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 transition ${
                bill.active
                  ? 'border-slate-800 bg-[#101726]'
                  : 'border-slate-900 bg-slate-950/60 opacity-55'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Repeat className="h-3.5 w-3.5 text-amber-400" />
                  <p className="truncate text-sm font-semibold text-white">{bill.title}</p>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {cat.label} • Todo dia {bill.dayOfMonth} •{' '}
                  {inMonth ? (
                    <span className="text-emerald-400">No mês atual</span>
                  ) : (
                    <span className="text-amber-300">Prevista no cálculo</span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-num text-sm font-bold text-white">
                  {formatBRL(bill.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleBillActive(bill.id)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                    bill.active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {bill.active ? 'Ativa' : 'Pausada'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBill(bill.id)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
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
