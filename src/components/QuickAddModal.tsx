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
          isMandatory: kind === 'expense',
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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-[#1F2430] bg-[#0D0F14] p-5 pb-7 shadow-2xl sm:rounded-3xl safe-bottom">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="quick-add-title" className="text-base font-bold text-[#F8FAFC]">
            Novo lançamento
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#1F2430] bg-[#14171F] text-[#8A94A6] hover:text-[#F8FAFC]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-[#1F2430] bg-[#060709] p-1">
            <button
              type="button"
              onClick={() => handleKindSwitch('expense')}
              className={`h-10 rounded-full text-xs font-bold transition ${
                kind === 'expense'
                  ? 'bg-[#14171F] text-[#F8FAFC] ring-1 ring-[#1F2430]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              Saída / Gasto
            </button>
            <button
              type="button"
              onClick={() => handleKindSwitch('income')}
              className={`h-10 rounded-full text-xs font-bold transition ${
                kind === 'income'
                  ? 'bg-[#2CE5A7] text-[#060709]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              Entrada
            </button>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8A94A6]">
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
              className="font-mono-num w-full rounded-2xl border border-[#1F2430] bg-[#060709] px-4 py-3 text-2xl font-bold text-[#F8FAFC] placeholder:text-[#5B6475] focus:border-[#2CE5A7] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-[#8A94A6]">Descrição</label>
              <input
                type="text"
                placeholder={kind === 'expense' ? 'Ex: Mercado, Uber, Luz...' : 'Ex: Salário, Pix...'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm text-[#F8FAFC] placeholder:text-[#5B6475] focus:border-[#2CE5A7] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8A94A6]">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#1F2430] bg-[#060709] px-2.5 text-xs text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-[#8A94A6]">Categoria</label>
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
                      if (
                        cat === 'moradia' ||
                        cat === 'cartao' ||
                        cat === 'contas' ||
                        cat === 'assinaturas'
                      ) {
                        setIsMandatory(true);
                      }
                    }}
                    className={`h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#2CE5A7] text-[#060709]'
                        : 'border border-[#1F2430] bg-[#14171F] text-[#8A94A6] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {kind === 'expense' && (
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[#8A94A6]">
                Frequência
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['daily', 'Diário'],
                    ['monthly', 'Mensal'],
                    ['recurring', 'Fixo'],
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
                    className={`h-10 rounded-xl text-xs font-semibold transition ${
                      frequency === key
                        ? 'bg-[#F8FAFC] text-[#060709]'
                        : 'border border-[#1F2430] bg-[#060709] text-[#8A94A6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === 'expense' && frequency === 'installment' && (
            <div className="flex items-center justify-between rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#8A94A6]">Número de parcelas</span>
              <input
                type="number"
                min={2}
                max={36}
                value={installments}
                onChange={(e) => setInstallments(Math.max(2, Number(e.target.value) || 2))}
                className="font-mono-num h-9 w-16 rounded-lg border border-[#1F2430] bg-[#14171F] text-center text-sm font-bold text-[#F8FAFC]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {kind === 'expense' && (
              <button
                type="button"
                onClick={() => setIsMandatory((v) => !v)}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                  isMandatory
                    ? 'border-[#F5B942]/40 bg-[#F5B942]/10 text-[#F5B942]'
                    : 'border-[#1F2430] bg-[#060709] text-[#8A94A6]'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                {isMandatory ? 'Obrigatória' : 'Gasto livre'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPaid((v) => !v)}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                kind === 'income' ? 'col-span-2' : ''
              } ${
                isPaid
                  ? 'border-[#2CE5A7]/40 bg-[#2CE5A7]/10 text-[#2CE5A7]'
                  : 'border-[#1F2430] bg-[#060709] text-[#8A94A6]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPaid ? (kind === 'income' ? 'Já recebido' : 'Já pago') : 'Pendente'}
            </button>
          </div>

          {frequency === 'recurring' && (
            <div className="flex items-center gap-2 rounded-xl border border-[#1F2430] bg-[#14171F] px-3 py-2 text-[11px] text-[#8A94A6]">
              <Repeat className="h-3.5 w-3.5 shrink-0 text-[#F5B942]" />
              Entra nas suas contas fixas para descontar da sobra todo mês.
            </div>
          )}

          <button
            type="submit"
            className="h-12 w-full rounded-full bg-[#2CE5A7] text-sm font-bold text-[#060709] transition hover:brightness-105 active:scale-[0.99]"
          >
            Salvar lançamento
          </button>
        </form>
      </div>
    </div>
  );
}
