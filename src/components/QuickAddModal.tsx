'use client';

import { useState } from 'react';
import { X, Repeat, ShieldAlert, CheckCircle2 } from 'lucide-react';
import {
  ExpenseCategory,
  ExpenseFrequency,
  RecurringBill,
  Transaction,
  TransactionKind,
} from '../types/finance';
import { CATEGORY_META, createId, getTodayISO, shiftMonth } from '../lib/format';

interface QuickAddModalProps {
  open: boolean;
  defaultKind?: TransactionKind;
  monthKey: string;
  onClose: () => void;
  onSaveTransactions: (txs: Transaction[], newRecurring?: RecurringBill) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'alimentacao',
  'cartao',
  'contas',
  'moradia',
  'assinaturas',
  'transporte',
  'saude',
  'lazer',
  'educacao',
  'outros',
];

const INCOME_CATEGORIES: ExpenseCategory[] = ['salario', 'renda_extra'];

export function QuickAddModal({
  open,
  defaultKind = 'expense',
  monthKey,
  onClose,
  onSaveTransactions,
}: QuickAddModalProps) {
  const [kind, setKind] = useState<TransactionKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(
    defaultKind === 'income' ? 'salario' : 'alimentacao'
  );
  const [frequency, setFrequency] = useState<ExpenseFrequency>('daily');
  const [installments, setInstallments] = useState(2);
  const [isMandatory, setIsMandatory] = useState(false);
  const [isPaid, setIsPaid] = useState(true);
  const [date, setDate] = useState(() => {
    const today = getTodayISO();
    return today.startsWith(monthKey) ? today : `${monthKey}-10`;
  });

  if (!open) return null;

  const categories = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleKindSwitch(next: TransactionKind) {
    setKind(next);
    setCategory(next === 'income' ? 'salario' : 'alimentacao');
    if (next === 'income') {
      setIsMandatory(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(amountStr.replace(',', '.'));
    if (!title.trim() || !Number.isFinite(numeric) || numeric <= 0) return;

    const txMonthKey = date.slice(0, 7);
    const dayOfMonth = Number(date.slice(8, 10)) || 10;

    if (kind === 'expense' && frequency === 'installment' && installments > 1) {
      const perInstallment = Number((numeric / installments).toFixed(2));
      const created: Transaction[] = [];
      for (let i = 0; i < installments; i++) {
        const targetMonth = shiftMonth(txMonthKey, i);
        const dayStr = String(Math.min(dayOfMonth, 28)).padStart(2, '0');
        created.push({
          id: createId('tx'),
          title: `${title.trim()} (${i + 1}/${installments})`,
          amount: perInstallment,
          kind: 'expense',
          category,
          date: `${targetMonth}-${dayStr}`,
          monthKey: targetMonth,
          frequency: 'installment',
          isMandatory: true,
          isPaid: i === 0 ? isPaid : false,
          installmentCurrent: i + 1,
          installmentTotal: installments,
          source: 'manual',
        });
      }
      onSaveTransactions(created);
    } else {
      let recurringRule: RecurringBill | undefined;
      if (frequency === 'recurring') {
        recurringRule = {
          id: createId('rec'),
          title: title.trim(),
          amount: numeric,
          kind,
          category,
          dayOfMonth,
          isMandatory: kind === 'expense' ? true : false,
          active: true,
        };
      }

      const tx: Transaction = {
        id: createId('tx'),
        title: title.trim(),
        amount: numeric,
        kind,
        category,
        date,
        monthKey: txMonthKey,
        frequency,
        isMandatory: kind === 'expense' ? isMandatory || frequency === 'recurring' : false,
        isPaid,
        recurringRuleId: recurringRule?.id,
        source: 'manual',
      };

      onSaveTransactions([tx], recurringRule);
    }

    setTitle('');
    setAmountStr('');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-lg rounded-t-3xl border border-slate-800 bg-[#101726] p-5 pb-7 shadow-2xl sm:rounded-3xl safe-bottom">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Novo Lançamento</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800/80 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Tipo */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => handleKindSwitch('expense')}
              className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                kind === 'expense'
                  ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Saída / Gasto
            </button>
            <button
              type="button"
              onClick={() => handleKindSwitch('income')}
              className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                kind === 'income'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Entrada / Receita
            </button>
          </div>

          {/* Valor */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              {frequency === 'installment' ? 'Valor total da compra (R$)' : 'Valor (R$)'}
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              required
              autoFocus
              className="font-mono-num w-full rounded-2xl border border-slate-700/80 bg-slate-900/90 px-4 py-3 text-2xl font-bold text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Descrição e Data */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">Descrição</label>
              <input
                type="text"
                placeholder={kind === 'expense' ? 'Ex: Mercado, Uber, Luz...' : 'Ex: Salário, Freela...'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Categorias */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Categoria</label>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => {
                const meta = CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      if (cat === 'moradia' || cat === 'cartao' || cat === 'contas' || cat === 'assinaturas') {
                        setIsMandatory(true);
                      }
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frequência */}
          {kind === 'expense' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Tipo de gasto</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['daily', 'Diário'],
                    ['monthly', 'Mensal'],
                    ['recurring', 'Recorrente'],
                    ['installment', 'Parcelado'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setFrequency(key);
                      if (key === 'recurring' || key === 'installment') setIsMandatory(true);
                    }}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      frequency === key
                        ? 'bg-slate-100 text-slate-950'
                        : 'bg-slate-900 text-slate-400 ring-1 ring-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === 'expense' && frequency === 'installment' && (
            <div className="flex items-center justify-between rounded-xl bg-slate-900/90 px-3.5 py-2.5 ring-1 ring-slate-800">
              <span className="text-xs font-medium text-slate-300">Número de parcelas</span>
              <input
                type="number"
                min={2}
                max={36}
                value={installments}
                onChange={(e) => setInstallments(Math.max(2, Number(e.target.value) || 2))}
                className="font-mono-num w-16 rounded-lg bg-slate-800 px-2 py-1 text-center text-sm font-bold text-white"
              />
            </div>
          )}

          {/* Flags: Obrigatório e Pago */}
          <div className="grid grid-cols-2 gap-2.5">
            {kind === 'expense' && (
              <button
                type="button"
                onClick={() => setIsMandatory((v) => !v)}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  isMandatory
                    ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                    : 'bg-slate-900 text-slate-400 ring-1 ring-slate-800'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                {isMandatory ? 'Conta obrigatória' : 'Gasto livre'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPaid((v) => !v)}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                kind === 'income' ? 'col-span-2' : ''
              } ${
                isPaid
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-slate-900 text-slate-400 ring-1 ring-slate-800'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPaid ? (kind === 'income' ? 'Já recebido' : 'Já pago') : 'Pendente'}
            </button>
          </div>

          {frequency === 'recurring' && (
            <div className="flex items-center gap-2 rounded-xl bg-sky-500/10 px-3 py-2 text-[11px] text-sky-300">
              <Repeat className="h-3.5 w-3.5 shrink-0" />
              Será salvo nas suas contas recorrentes para aparecer automaticamente todo mês.
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.99]"
          >
            Salvar Lançamento
          </button>
        </form>
      </div>
    </div>
  );
}
