'use client';

import { useEffect, useRef, useState } from 'react';
import { X, Repeat, ShieldAlert, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  ExpenseCategory,
  ExpenseFrequency,
  RecurringBill,
  Transaction,
  TransactionKind,
} from '../types/finance';
import { countMonthsInclusive } from '../lib/financeMath';
import {
  CATEGORY_META,
  createId,
  dueDateISO,
  formatBRL,
  formatCurrencyMask,
  formatMonthLabel,
  getTodayISO,
  numberToCurrencyMask,
  parseBRLInput,
  shiftMonth,
} from '../lib/format';

interface QuickAddModalProps {
  open: boolean;
  defaultKind?: TransactionKind;
  editingTransaction?: Transaction | null;
  monthKey: string;
  onClose: () => void;
  onSaveTransactions: (txs: Transaction[], newRecurring?: RecurringBill) => Promise<boolean>;
  onUpdateTransaction?: (
    id: string,
    patch: Partial<Transaction>,
    syncRecurring?: boolean
  ) => Promise<boolean>;
}

const TOP_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'alimentacao',
  'cartao',
  'contas',
  'transporte',
];

const MORE_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'moradia',
  'assinaturas',
  'saude',
  'lazer',
  'educacao',
  'outros',
  'investimento',
];

const INCOME_CATEGORIES: ExpenseCategory[] = ['salario', 'renda_extra', 'investimento'];

export function QuickAddModal({
  open,
  defaultKind = 'expense',
  editingTransaction = null,
  monthKey,
  onClose,
  onSaveTransactions,
  onUpdateTransaction,
}: QuickAddModalProps) {
  const [kind, setKind] = useState<TransactionKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>(
    defaultKind === 'income' ? 'salario' : 'alimentacao'
  );
  const [frequency, setFrequency] = useState<ExpenseFrequency>('daily');
  const [installmentsStr, setInstallmentsStr] = useState('2');
  const [installmentValueMode, setInstallmentValueMode] = useState<'total' | 'per_installment'>(
    'total'
  );
  const [recurringEndMonth, setRecurringEndMonth] = useState('');
  const [syncRecurringBill, setSyncRecurringBill] = useState(false);
  const [isMandatory, setIsMandatory] = useState(false);
  const [isPaid, setIsPaid] = useState(true);
  const [paidTouched, setPaidTouched] = useState(false); // a pessoa escolheu o status à mão
  const [date, setDate] = useState(() => {
    const today = getTodayISO();
    return today.startsWith(monthKey) ? today : `${monthKey}-10`;
  });
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const isEditing = Boolean(editingTransaction);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setSaving(false);
    setPaidTouched(false);

    if (editingTransaction) {
      setKind(editingTransaction.kind);
      setTitle(editingTransaction.title);
      setAmountStr(numberToCurrencyMask(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setFrequency(editingTransaction.frequency);
      setIsMandatory(editingTransaction.isMandatory);
      setIsPaid(editingTransaction.isPaid);
      setDate(editingTransaction.date);
      setSyncRecurringBill(
        Boolean(editingTransaction.recurringRuleId && editingTransaction.category !== 'cartao')
      );
      setShowAllCategories(MORE_EXPENSE_CATEGORIES.includes(editingTransaction.category));
      setShowAdvanced(true);
      return;
    }

    setKind(defaultKind);
    setTitle('');
    setAmountStr('');
    setCategory(defaultKind === 'income' ? 'salario' : 'alimentacao');
    setIsMandatory(false);
    setFrequency('daily');
    setInstallmentsStr('2');
    setInstallmentValueMode('total');
    setRecurringEndMonth('');
    setSyncRecurringBill(false);
    setShowAllCategories(false);
    setShowAdvanced(false);
    const today = getTodayISO();
    const initialDate = today.startsWith(monthKey) ? today : `${monthKey}-10`;
    setDate(initialDate);
    setIsPaid(initialDate <= today); // data futura ainda não foi paga
  }, [open, defaultKind, monthKey, editingTransaction]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) {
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
  }, [open, onClose, saving]);

  if (!open) return null;

  const visibleExpenseCategories = showAllCategories
    ? [...TOP_EXPENSE_CATEGORIES, ...MORE_EXPENSE_CATEGORIES]
    : TOP_EXPENSE_CATEGORIES;

  const categories = kind === 'income' ? INCOME_CATEGORIES : visibleExpenseCategories;

  function handleKindSwitch(next: TransactionKind) {
    setKind(next);
    setCategory(next === 'income' ? 'salario' : 'alimentacao');
    if (next === 'income') {
      setIsMandatory(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const numeric = parseBRLInput(amountStr);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setFormError('Informe um valor maior que zero.');
      return;
    }
    if (!title.trim()) {
      setFormError('Digite uma descrição para o lançamento.');
      return;
    }

    setSaving(true);
    const txMonthKey = date.slice(0, 7);
    const dayOfMonth = Number(date.slice(8, 10)) || 10;

    if (editingTransaction && onUpdateTransaction) {
      const ok = await onUpdateTransaction(
        editingTransaction.id,
        {
          title: title.trim(),
          amount: numeric,
          date,
          monthKey: txMonthKey,
          category,
          isMandatory: kind === 'expense' ? isMandatory : false,
          isPaid,
        },
        Boolean(editingTransaction.recurringRuleId && syncRecurringBill)
      );
      setSaving(false);
      if (ok) {
        onClose();
      } else {
        setFormError('Não foi possível atualizar. Tente novamente.');
      }
      return;
    }

    const installments = Math.min(36, Math.max(2, Number(installmentsStr) || 2));
    let ok = false;
    if (kind === 'expense' && frequency === 'installment' && installments > 1) {
      const totalCents = Math.round(numeric * 100);
      const baseCents = Math.floor(totalCents / installments);
      const remainderCents = totalCents - baseCents * installments;
      const created: Transaction[] = [];
      for (let i = 0; i < installments; i++) {
        const targetMonth = shiftMonth(txMonthKey, i);
        const amountForInstallment =
          installmentValueMode === 'per_installment'
            ? Number(numeric.toFixed(2))
            : Number(
                ((i === installments - 1 ? baseCents + remainderCents : baseCents) / 100).toFixed(2)
              );
        created.push({
          id: createId('tx'),
          title: `${title.trim()} (${i + 1}/${installments})`,
          amount: amountForInstallment,
          kind: 'expense',
          category,
          date: dueDateISO(dayOfMonth, targetMonth),
          monthKey: targetMonth,
          frequency: 'installment',
          isMandatory: true,
          isPaid: i === 0 ? isPaid : false,
          installmentCurrent: i + 1,
          installmentTotal: installments,
          source: 'manual',
        });
      }
      ok = await onSaveTransactions(created);
    } else {
      let recurringRule: RecurringBill | undefined;
      if (frequency === 'recurring') {
        const effectiveEnd =
          recurringEndMonth && recurringEndMonth >= txMonthKey ? recurringEndMonth : null;
        recurringRule = {
          id: createId('rec'),
          title: title.trim(),
          amount: numeric,
          kind,
          category,
          dayOfMonth,
          startMonth: txMonthKey,
          endMonth: effectiveEnd,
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

      ok = await onSaveTransactions([tx], recurringRule);
    }

    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setFormError('Erro ao salvar. Seus dados continuam aqui — tente novamente.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-hairline bg-surface p-5 pb-7 shadow-2xl sm:rounded-3xl safe-bottom"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="quick-add-title" className="text-base font-bold text-ink">
            {isEditing ? 'Editar lançamento' : 'Novo lançamento'}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-secondary hover:text-ink"
            aria-label="Fechar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isEditing && (
            <div className="grid grid-cols-2 gap-1.5 rounded-full border border-hairline bg-obsidian p-1">
              <button
                type="button"
                onClick={() => handleKindSwitch('expense')}
                aria-pressed={kind === 'expense'}
                className={`h-11 rounded-full text-xs font-bold transition ${
                  kind === 'expense'
                    ? 'bg-ink text-obsidian'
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
                  kind === 'income' ? 'bg-mint text-obsidian' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Entrada
              </button>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-coral/35 bg-coral/10 px-3 py-2 text-xs font-semibold text-coral"
            >
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="qa-amount"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
            >
              {frequency === 'installment'
                ? installmentValueMode === 'per_installment'
                  ? 'Valor de cada parcela (R$)'
                  : 'Valor total da compra (R$)'
                : frequency === 'recurring'
                  ? 'Valor mensal (R$)'
                  : 'Valor (R$)'}
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-hairline bg-obsidian px-4 transition focus-within:border-mint">
              <span className="font-mono-num text-base font-bold text-ink-muted">R$</span>
              <input
                id="qa-amount"
                type="text"
                inputMode="numeric"
                placeholder="0,00"
                value={amountStr}
                onChange={(e) => setAmountStr(formatCurrencyMask(e.target.value))}
                required
                className="font-mono-num w-full bg-transparent py-3 text-2xl font-bold text-ink placeholder:text-ink-muted focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2.5">
            <div className="col-span-3">
              <label
                htmlFor="qa-title"
                className="mb-1 block text-[11px] font-medium text-ink-secondary"
              >
                Descrição
              </label>
              <input
                id="qa-title"
                type="text"
                placeholder={
                  kind === 'expense' ? 'Ex: Mercado, Uber, Luz...' : 'Ex: Salário, Pix...'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <label
                htmlFor="qa-date"
                className="mb-1 block text-[11px] font-medium text-ink-secondary"
              >
                Data
              </label>
              <input
                id="qa-date"
                type="date"
                value={date}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setDate(nextDate);
                  if (recurringEndMonth && recurringEndMonth < nextDate.slice(0, 7)) {
                    setRecurringEndMonth('');
                  }
                  if (!isEditing && nextDate && !paidTouched) setIsPaid(nextDate <= getTodayISO());
                }}
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-2.5 text-xs text-ink focus:border-mint focus:outline-none"
              />
            </div>
          </div>

          {/* Categorias (4 principais + "Mais" para reduzir carga cognitiva) */}
          <div>
            <span className="mb-1.5 block text-[11px] font-medium text-ink-secondary">
              Categoria
            </span>
            <div className="flex flex-wrap gap-2">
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
                      if (!isEditing) {
                        const autoMandatory =
                          cat === 'moradia' ||
                          cat === 'cartao' ||
                          cat === 'contas' ||
                          cat === 'assinaturas';
                        setIsMandatory(autoMandatory);
                      }
                    }}
                    className={`h-11 rounded-full px-3.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-mint text-obsidian'
                        : 'border border-hairline bg-surface-elevated text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}

              {kind === 'expense' && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories((v) => !v)}
                  className="h-11 rounded-full border border-hairline bg-obsidian px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink"
                >
                  {showAllCategories ? 'Menos' : '+ Mais'}
                </button>
              )}
            </div>
          </div>

          {/* Repetição (Avulso / Fixo mensal / Parcelado) sempre visível no nível principal */}
          {!isEditing && (
            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-ink-secondary">
                Tipo de lançamento
              </span>
              <div
                className={`grid gap-1.5 ${kind === 'expense' ? 'grid-cols-3' : 'grid-cols-2'}`}
              >
                {(kind === 'expense'
                  ? ([
                      ['daily', 'Avulso'],
                      ['recurring', 'Fixo'],
                      ['installment', 'Parcelado'],
                    ] as const)
                  : ([
                      ['daily', 'Avulso'],
                      ['recurring', 'Fixo mensal'],
                    ] as const)
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={frequency === key}
                    onClick={() => {
                      setFrequency(key);
                      if (kind === 'expense' && (key === 'recurring' || key === 'installment')) {
                        setIsMandatory(true);
                      }
                    }}
                    className={`h-11 whitespace-nowrap rounded-xl px-2 text-xs font-semibold transition ${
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

          {kind === 'expense' && !isEditing && frequency === 'installment' && (
            <div className="space-y-2.5 rounded-xl border border-hairline bg-obsidian p-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-full border border-hairline bg-surface p-1">
                <button
                  type="button"
                  aria-pressed={installmentValueMode === 'total'}
                  onClick={() => setInstallmentValueMode('total')}
                  className={`h-11 whitespace-nowrap rounded-full px-2 text-xs font-semibold transition ${
                    installmentValueMode === 'total'
                      ? 'bg-ink text-obsidian'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Valor total
                </button>
                <button
                  type="button"
                  aria-pressed={installmentValueMode === 'per_installment'}
                  onClick={() => setInstallmentValueMode('per_installment')}
                  className={`h-11 whitespace-nowrap rounded-full px-2 text-xs font-semibold transition ${
                    installmentValueMode === 'per_installment'
                      ? 'bg-ink text-obsidian'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Valor da parcela
                </button>
              </div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="qa-installments"
                  className="text-xs font-medium text-ink-secondary"
                >
                  Número de parcelas
                </label>
                <input
                  id="qa-installments"
                  type="text"
                  inputMode="numeric"
                  value={installmentsStr}
                  onChange={(e) => setInstallmentsStr(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  onBlur={() => {
                    const n = Math.min(36, Math.max(2, Number(installmentsStr) || 2));
                    setInstallmentsStr(String(n));
                  }}
                  className="font-mono-num h-11 w-16 rounded-lg border border-hairline bg-surface text-center text-sm font-bold text-ink focus:border-mint focus:outline-none"
                />
              </div>
              {(() => {
                const count = Math.min(36, Math.max(2, Number(installmentsStr) || 2));
                const parsedVal = parseBRLInput(amountStr);
                const startM = date.slice(0, 7);
                const endM = shiftMonth(startM, Math.max(count - 1, 0));
                const hasVal = Number.isFinite(parsedVal) && parsedVal > 0;
                const perVal = hasVal
                  ? installmentValueMode === 'per_installment'
                    ? parsedVal
                    : parsedVal / count
                  : 0;
                const totalVal = hasVal
                  ? installmentValueMode === 'per_installment'
                    ? parsedVal * count
                    : parsedVal
                  : 0;
                return (
                  <p className="text-[11px] leading-relaxed text-mint">
                    Serão criadas <strong>{count} parcelas</strong>
                    {perVal > 0 ? ` de ${formatBRL(perVal)}` : ''}
                    {installmentValueMode === 'per_installment' && totalVal > 0
                      ? ` (Total ${formatBRL(totalVal)})`
                      : ''}
                    : <strong>{formatMonthLabel(startM)}</strong> →{' '}
                    <strong>{formatMonthLabel(endM)}</strong>
                  </p>
                );
              })()}
            </div>
          )}

          {!isEditing && frequency === 'recurring' && (() => {
            const startM = date.slice(0, 7);
            const endOpts = Array.from({ length: 24 }, (_, idx) => shiftMonth(startM, idx));
            const monthsCount =
              recurringEndMonth && recurringEndMonth >= startM
                ? countMonthsInclusive(startM, recurringEndMonth)
                : 0;
            const parsedVal = parseBRLInput(amountStr);
            const totalPeriod =
              monthsCount > 0 && Number.isFinite(parsedVal) && parsedVal > 0
                ? parsedVal * monthsCount
                : 0;
            return (
              <div className="space-y-2.5 rounded-xl border border-hairline bg-obsidian p-3">
                <div className="flex items-center gap-2 text-[11px] text-ink-secondary">
                  <Repeat className="h-3.5 w-3.5 shrink-0 text-amber-bill" />
                  <span>
                    Entra todo mês a partir de{' '}
                    <strong className="text-ink">{formatMonthLabel(startM)}</strong> nas contas
                    fixas.
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="qa-recurring-end"
                    className="shrink-0 text-xs font-medium text-ink-secondary"
                  >
                    Termina em
                  </label>
                  <select
                    id="qa-recurring-end"
                    value={recurringEndMonth}
                    onChange={(e) => setRecurringEndMonth(e.target.value)}
                    className="h-11 min-w-0 flex-1 rounded-lg border border-hairline bg-surface px-3 text-right text-xs font-semibold text-ink focus:border-mint focus:outline-none"
                  >
                    <option value="">Sem término</option>
                    {endOpts.map((mk) => (
                      <option key={mk} value={mk}>
                        {formatMonthLabel(mk)}
                      </option>
                    ))}
                  </select>
                </div>
                {monthsCount > 0 && (
                  <p className="text-[11px] leading-relaxed text-mint">
                    <strong>{formatMonthLabel(startM)}</strong> →{' '}
                    <strong>{formatMonthLabel(recurringEndMonth)}</strong> •{' '}
                    <strong>
                      {monthsCount} {monthsCount === 1 ? 'mês' : 'meses'}
                    </strong>
                    {totalPeriod > 0 ? ` • Total ${formatBRL(totalPeriod)}` : ''}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Divulgação progressiva: Status e Obrigatória */}
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-hairline bg-obsidian px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink"
          >
            <span className="truncate">
              Status ({isMandatory ? 'Obrigatória' : 'Livre'} •{' '}
              {isPaid ? (kind === 'income' ? 'Recebido' : 'Pago') : 'Pendente'})
            </span>
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>

          {showAdvanced && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-hairline bg-obsidian/70 p-3">
              {kind === 'expense' && (
                <button
                  type="button"
                  aria-pressed={isMandatory}
                  onClick={() => setIsMandatory((v) => !v)}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                    isMandatory
                      ? 'border-amber-bill/40 bg-amber-bill/10 text-amber-bill'
                      : 'border-hairline bg-surface text-ink-secondary'
                  }`}
                >
                  <ShieldAlert className="h-4 w-4" />
                  {isMandatory ? 'Obrigatória' : 'Gasto livre'}
                </button>
              )}

              <button
                type="button"
                aria-pressed={isPaid}
                onClick={() => {
                  setPaidTouched(true);
                  setIsPaid((v) => !v);
                }}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                  kind === 'income' ? 'col-span-2' : ''
                } ${
                  isPaid
                    ? 'border-mint/40 bg-mint/10 text-mint'
                    : 'border-hairline bg-surface text-ink-secondary'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isPaid ? (kind === 'income' ? 'Já recebido' : 'Já pago') : 'Pendente'}
              </button>
            </div>
          )}

          {isEditing && editingTransaction?.recurringRuleId && (
            <button
              type="button"
              aria-pressed={syncRecurringBill}
              onClick={() => setSyncRecurringBill((v) => !v)}
              className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition ${
                syncRecurringBill
                  ? 'border-mint/40 bg-mint/10 text-mint'
                  : 'border-hairline bg-obsidian text-ink-secondary'
              }`}
            >
              <Repeat className="h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">
                  Atualizar também a conta fixa (próximos meses)
                </p>
                <p className="mt-0.5 text-[11px] opacity-80">
                  {syncRecurringBill
                    ? 'Aplica o novo valor na aba Contas fixas e nos próximos meses pendentes.'
                    : 'Altera apenas este mês — mantém a conta fixa original nos próximos meses.'}
                </p>
              </div>
            </button>
          )}

          <button
            type="submit"
            disabled={saving}
            className="h-12 w-full rounded-full bg-mint text-sm font-bold text-obsidian transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
          >
            {saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Salvar lançamento'}
          </button>
        </form>
      </div>
    </div>
  );
}
