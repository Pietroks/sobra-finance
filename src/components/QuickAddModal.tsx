'use client';

import { useEffect, useRef, useState } from 'react';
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
  const dialogRef = useRef<HTMLDivElement>(null);

  // Sincroniza tipo e data sempre que o modal abrir ou o mês mudar
  useEffect(() => {
    if (!open) return;
    setKind(defaultKind);
    setCategory(defaultKind === 'income' ? 'salario' : 'alimentacao');
    setIsMandatory(false);
    setFrequency('daily');
    setIsPaid(true);
    const today = getTodayISO();
    setDate(today.startsWith(monthKey) ? today : `${monthKey}-10`);
  }, [open, defaultKind, monthKey]);

  // Fechar com Escape + focus trap de Tab + restaurar foco ao fechar
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-t-3xl border border-hairline bg-surface p-5 pb-7 shadow-2xl sm:rounded-3xl safe-bottom"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="quick-add-title" className="text-base font-bold text-ink">
            Novo lançamento
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-secondary hover:text-ink"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-hairline bg-obsidian p-1">
            <button
              type="button"
              onClick={() => handleKindSwitch('expense')}
              aria-pressed={kind === 'expense'}
              className={`h-11 rounded-full text-xs font-bold transition ${
                kind === 'expense'
                  ? 'bg-surface-elevated text-ink ring-1 ring-hairline'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Saída / Gasto
            </button>
            <button
              type="button"
              onClick={() => handleKindSwitch('income')}
              aria-pressed={kind === 'income'}
              className={`h-11 rounded-full text-xs font-bold transition ${
                kind === 'income'
                  ? 'bg-mint text-obsidian'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Entrada
            </button>
          </div>

          <div>
            <label
              htmlFor="qa-amount"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
            >
              {frequency === 'installment' ? 'Valor total da compra (R$)' : 'Valor (R$)'}
            </label>
            <input
              id="qa-amount"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              required
              autoFocus
              className="font-mono-num w-full rounded-2xl border border-hairline bg-obsidian px-4 py-3 text-2xl font-bold text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label htmlFor="qa-title" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                Descrição
              </label>
              <input
                id="qa-title"
                type="text"
                placeholder={kind === 'expense' ? 'Ex: Mercado, Uber, Luz...' : 'Ex: Salário, Pix...'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="qa-date" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                Data
              </label>
              <input
                id="qa-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-2.5 text-xs text-ink focus:border-mint focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-medium text-ink-secondary">Categoria</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => {
                const meta = CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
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
                    className={`h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition ${
                      active
                        ? 'bg-mint text-obsidian'
                        : 'border border-hairline bg-surface-elevated text-ink-secondary hover:text-ink'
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
              <span className="mb-1.5 block text-[11px] font-medium text-ink-secondary">
                Frequência
              </span>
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
                    aria-pressed={frequency === key}
                    onClick={() => {
                      setFrequency(key);
                      if (key === 'recurring' || key === 'installment') setIsMandatory(true);
                    }}
                    className={`h-11 rounded-xl text-xs font-semibold transition ${
                      frequency === key
                        ? 'bg-ink text-obsidian'
                        : 'border border-hairline bg-obsidian text-ink-secondary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === 'expense' && frequency === 'installment' && (
            <div className="flex items-center justify-between rounded-xl border border-hairline bg-obsidian px-3.5 py-2">
              <label htmlFor="qa-installments" className="text-xs font-medium text-ink-secondary">
                Número de parcelas
              </label>
              <input
                id="qa-installments"
                type="number"
                min={2}
                max={36}
                value={installments}
                onChange={(e) => setInstallments(Math.max(2, Number(e.target.value) || 2))}
                className="font-mono-num h-11 w-16 rounded-lg border border-hairline bg-surface-elevated text-center text-sm font-bold text-ink"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {kind === 'expense' && (
              <button
                type="button"
                aria-pressed={isMandatory}
                onClick={() => setIsMandatory((v) => !v)}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                  isMandatory
                    ? 'border-amber-bill/40 bg-amber-bill/10 text-amber-bill'
                    : 'border-hairline bg-obsidian text-ink-secondary'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                {isMandatory ? 'Obrigatória' : 'Gasto livre'}
              </button>
            )}

            <button
              type="button"
              aria-pressed={isPaid}
              onClick={() => setIsPaid((v) => !v)}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                kind === 'income' ? 'col-span-2' : ''
              } ${
                isPaid
                  ? 'border-mint/40 bg-mint/10 text-mint'
                  : 'border-hairline bg-obsidian text-ink-secondary'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPaid ? (kind === 'income' ? 'Já recebido' : 'Já pago') : 'Pendente'}
            </button>
          </div>

          {frequency === 'recurring' && (
            <div className="flex items-center gap-2 rounded-xl border border-hairline bg-surface-elevated px-3 py-2 text-[11px] text-ink-secondary">
              <Repeat className="h-3.5 w-3.5 shrink-0 text-amber-bill" />
              Entra nas suas contas fixas para descontar da sobra todo mês.
            </div>
          )}

          <button
            type="submit"
            className="h-12 w-full rounded-full bg-mint text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.99]"
          >
            Salvar lançamento
          </button>
        </form>
      </div>
    </div>
  );
}
