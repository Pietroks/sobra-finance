'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2, Check, X, CalendarRange } from 'lucide-react';
import { ExpenseCategory, RecurringBill, Transaction } from '../types/finance';
import { countMonthsInclusive, isBillActiveForMonth } from '../lib/financeMath';
import {
  CATEGORY_META,
  createId,
  formatBRL,
  formatCurrencyMask,
  formatMonthLabel,
  formatShortDate,
  numberToCurrencyMask,
  parseBRLInput,
  shiftMonth,
} from '../lib/format';

interface BillsViewProps {
  bills: RecurringBill[];
  allTransactions: Transaction[];
  monthKey: string;
  existingRuleIdsInMonth: Set<string>;
  hideValues: boolean;
  busyPayIds: Set<string>;
  onAddBill: (bill: RecurringBill) => Promise<boolean>;
  onUpdateBill: (id: string, patch: Partial<RecurringBill>) => Promise<boolean>;
  onToggleBillActive: (id: string) => void;
  onDeleteBill: (id: string) => void;
  onTogglePaid: (txId: string) => void;
  onJumpToMonth: (targetMonthKey: string) => void;
}

const TOP_BILL_CATEGORIES: ExpenseCategory[] = ['moradia', 'cartao', 'contas', 'assinaturas'];
const MORE_BILL_CATEGORIES: ExpenseCategory[] = [
  'alimentacao',
  'transporte',
  'saude',
  'educacao',
  'lazer',
  'outros',
];

export function BillsView({
  bills,
  allTransactions,
  monthKey,
  existingRuleIdsInMonth,
  hideValues,
  busyPayIds,
  onAddBill,
  onUpdateBill,
  onToggleBillActive,
  onDeleteBill,
  onTogglePaid,
  onJumpToMonth,
}: BillsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dayStr, setDayStr] = useState('10');
  const [startMonth, setStartMonth] = useState(monthKey);
  const [endMonth, setEndMonth] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('contas');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDayStr, setEditDayStr] = useState('10');
  const [editStartMonth, setEditStartMonth] = useState(monthKey);
  const [editEndMonth, setEditEndMonth] = useState('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('contas');
  const [editError, setEditError] = useState<string | null>(null);

  const monthOptions = Array.from({ length: 13 }, (_, idx) => shiftMonth(monthKey, idx));
  const endMonthOptions = Array.from({ length: 24 }, (_, idx) =>
    shiftMonth(startMonth || monthKey, idx)
  );
  const editEndMonthOptions = Array.from({ length: 24 }, (_, idx) =>
    shiftMonth(editStartMonth || monthKey, idx)
  );

  const totalMonthlyMandatory = bills
    .filter((b) => isBillActiveForMonth(b, monthKey) && b.kind === 'expense' && b.isMandatory)
    .reduce((sum, b) => sum + b.amount, 0);

  // Todas as parcelas pendentes (mês atual e meses futuros) visíveis aqui!
  const activeInstallments = allTransactions
    .filter((t) => t.frequency === 'installment' && !t.isPaid)
    .sort((a, b) => a.date.localeCompare(b.date));

  const visibleCats = showAllCats
    ? [...TOP_BILL_CATEGORIES, ...MORE_BILL_CATEGORIES]
    : TOP_BILL_CATEGORIES;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError(null);
    const amount = parseBRLInput(amountStr);
    if (!title.trim()) {
      setFormError('Informe o nome da conta fixa.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Informe um valor mensal maior que zero.');
      return;
    }

    setSaving(true);
    const parsedDay = Math.min(31, Math.max(1, Number(dayStr) || 10));
    const effectiveStart = startMonth || monthKey;
    const effectiveEnd = endMonth && endMonth >= effectiveStart ? endMonth : null;
    const ok = await onAddBill({
      id: createId('rec'),
      title: title.trim(),
      amount,
      kind: 'expense',
      category,
      dayOfMonth: parsedDay,
      startMonth: effectiveStart,
      endMonth: effectiveEnd,
      isMandatory: true,
      active: true,
    });
    setSaving(false);

    if (ok) {
      setTitle('');
      setAmountStr('');
      setStartMonth(monthKey);
      setEndMonth('');
      setShowForm(false);
    } else {
      setFormError('Erro ao salvar conta fixa. Tente novamente.');
    }
  }

  function startEdit(bill: RecurringBill) {
    setEditError(null);
    setEditingId(bill.id);
    setEditTitle(bill.title);
    setEditAmount(numberToCurrencyMask(bill.amount));
    setEditDayStr(String(bill.dayOfMonth));
    setEditStartMonth(bill.startMonth || monthKey);
    setEditEndMonth(bill.endMonth || '');
    setEditCategory(bill.category);
  }

  async function saveEdit(id: string) {
    if (saving) return;
    const amount = parseBRLInput(editAmount);
    if (!editTitle.trim() || !Number.isFinite(amount) || amount <= 0) {
      setEditError('Informe um nome e um valor maior que zero.');
      return;
    }
    setSaving(true);
    setEditError(null);
    const parsedDay = Math.min(31, Math.max(1, Number(editDayStr) || 10));
    const effectiveEditStart = editStartMonth || null;
    const effectiveEditEnd =
      editEndMonth && (!effectiveEditStart || editEndMonth >= effectiveEditStart)
        ? editEndMonth
        : null;
    const ok = await onUpdateBill(id, {
      title: editTitle.trim(),
      amount,
      dayOfMonth: parsedDay,
      startMonth: effectiveEditStart,
      endMonth: effectiveEditEnd,
      category: editCategory,
    });
    setSaving(false);
    if (ok) {
      setEditingId(null);
    } else {
      setEditError('Não foi possível salvar. Tente novamente.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Total fixo obrigatório / mês
            </span>
            <p className="font-mono-num mt-1.5 whitespace-nowrap text-2xl font-bold text-amber-bill sm:text-3xl">
              {formatBRL(totalMonthlyMandatory, hideValues)}
            </p>
            <p className="mt-1 text-[11px] text-ink-secondary">
              Contas ativas aparecem automaticamente no Início para marcar como pagas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowForm((v) => !v);
            }}
            className="flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-mint px-4 text-xs font-bold text-obsidian"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Fixa
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-hairline bg-surface p-4"
        >
          <h3 className="text-sm font-bold text-ink">Nova conta fixa</h3>
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-coral/35 bg-coral/10 px-3 py-2 text-xs font-semibold text-coral"
            >
              {formError}
            </div>
          )}
          <input
            type="text"
            aria-label="Nome da conta fixa"
            placeholder="Ex: Fatura do cartão, Aluguel, Internet..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
              <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Valor mensal (R$)"
                placeholder="0,00"
                value={amountStr}
                onChange={(e) => setAmountStr(formatCurrencyMask(e.target.value))}
                required
                className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
            </div>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
              <label htmlFor="bill-day" className="text-xs text-ink-secondary">
                Dia:
              </label>
              <input
                id="bill-day"
                type="text"
                inputMode="numeric"
                value={dayStr}
                onChange={(e) => setDayStr(e.target.value.replace(/\D/g, '').slice(0, 2))}
                onBlur={() => setDayStr(String(Math.min(31, Math.max(1, Number(dayStr) || 10))))}
                className="font-mono-num w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="bill-start-month"
                className="mb-1 block text-[11px] font-medium text-ink-secondary"
              >
                Começa em
              </label>
              <select
                id="bill-start-month"
                value={startMonth}
                onChange={(e) => {
                  const next = e.target.value;
                  setStartMonth(next);
                  if (endMonth && endMonth < next) setEndMonth('');
                }}
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs font-semibold text-ink focus:border-mint focus:outline-none"
              >
                {monthOptions.map((mk) => (
                  <option key={mk} value={mk} className="bg-obsidian text-ink">
                    {formatMonthLabel(mk)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="bill-end-month"
                className="mb-1 block text-[11px] font-medium text-ink-secondary"
              >
                Termina em
              </label>
              <select
                id="bill-end-month"
                value={endMonth}
                onChange={(e) => setEndMonth(e.target.value)}
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs font-semibold text-ink focus:border-mint focus:outline-none"
              >
                <option value="" className="bg-obsidian text-ink">
                  Sem término
                </option>
                {endMonthOptions.map((mk) => (
                  <option key={mk} value={mk} className="bg-obsidian text-ink">
                    {formatMonthLabel(mk)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {endMonth && endMonth >= (startMonth || monthKey) && (() => {
            const monthsCount = countMonthsInclusive(startMonth || monthKey, endMonth);
            const parsedVal = parseBRLInput(amountStr);
            const totalPeriod =
              Number.isFinite(parsedVal) && parsedVal > 0 ? parsedVal * monthsCount : 0;
            return (
              <p className="rounded-xl border border-mint/25 bg-mint/5 px-3 py-2 text-[11px] text-mint">
                {formatMonthLabel(startMonth || monthKey)} → {formatMonthLabel(endMonth)} •{' '}
                <strong>
                  {monthsCount} {monthsCount === 1 ? 'mês' : 'meses'}
                </strong>
                {totalPeriod > 0 ? ` • Total ${formatBRL(totalPeriod)}` : ''}
              </p>
            );
          })()}

          <div className="flex flex-wrap gap-2">
            {visibleCats.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={`h-11 rounded-full px-3.5 text-xs font-semibold ${
                  category === c
                    ? 'bg-ink text-obsidian'
                    : 'border border-hairline bg-surface-elevated text-ink-secondary'
                }`}
              >
                {CATEGORY_META[c].label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowAllCats((v) => !v)}
              className="h-11 rounded-full border border-hairline bg-obsidian px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink"
            >
              {showAllCats ? 'Menos' : '+ Mais'}
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Salvar conta fixa'}
          </button>
        </form>
      )}

      {/* LISTA DE CONTAS FIXAS — layout 2 linhas limpo (zero quebra feia no mobile) */}
      {bills.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">Nenhuma conta fixa cadastrada</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Adicione aluguel, fatura do cartão, internet ou mensalidades para o Sobra descontar
            automaticamente todo mês.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
          {bills.map((bill) => {
            const cat = CATEGORY_META[bill.category];
            const inMonth = existingRuleIdsInMonth.has(bill.id);
            const isEditing = editingId === bill.id;

            if (isEditing) {
              return (
                <div key={bill.id} className="space-y-2.5 p-4">
                  {editError && (
                    <p role="alert" className="text-xs font-semibold text-coral">
                      {editError}
                    </p>
                  )}
                  <div>
                    <label
                      htmlFor={`edit-bill-title-${bill.id}`}
                      className="mb-1 block text-[11px] font-medium text-ink-secondary"
                    >
                      Nome da conta
                    </label>
                    <input
                      id={`edit-bill-title-${bill.id}`}
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-sm text-ink focus:border-mint focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`edit-bill-amount-${bill.id}`}
                        className="mb-1 block text-[11px] font-medium text-ink-secondary"
                      >
                        Valor mensal (R$)
                      </label>
                      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                        <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                        <input
                          id={`edit-bill-amount-${bill.id}`}
                          type="text"
                          inputMode="numeric"
                          placeholder="0,00"
                          value={editAmount}
                          onChange={(e) => setEditAmount(formatCurrencyMask(e.target.value))}
                          className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-bill-day-${bill.id}`}
                        className="mb-1 block text-[11px] font-medium text-ink-secondary"
                      >
                        Dia de vencimento
                      </label>
                      <input
                        id={`edit-bill-day-${bill.id}`}
                        type="text"
                        inputMode="numeric"
                        value={editDayStr}
                        onChange={(e) => setEditDayStr(e.target.value.replace(/\D/g, '').slice(0, 2))}
                        onBlur={() =>
                          setEditDayStr(
                            String(Math.min(31, Math.max(1, Number(editDayStr) || 10)))
                          )
                        }
                        className="font-mono-num h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-sm text-ink focus:border-mint focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`edit-bill-start-${bill.id}`}
                        className="mb-1 block text-[11px] font-medium text-ink-secondary"
                      >
                        Começa em
                      </label>
                      <select
                        id={`edit-bill-start-${bill.id}`}
                        value={editStartMonth}
                        onChange={(e) => {
                          const next = e.target.value;
                          setEditStartMonth(next);
                          if (editEndMonth && editEndMonth < next) setEditEndMonth('');
                        }}
                        className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink focus:border-mint focus:outline-none"
                      >
                        {Array.from(new Set([editStartMonth, ...monthOptions]))
                          .filter(Boolean)
                          .sort()
                          .map((mk) => (
                            <option key={mk} value={mk}>
                              {formatMonthLabel(mk)}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`edit-bill-end-${bill.id}`}
                        className="mb-1 block text-[11px] font-medium text-ink-secondary"
                      >
                        Termina em
                      </label>
                      <select
                        id={`edit-bill-end-${bill.id}`}
                        value={editEndMonth}
                        onChange={(e) => setEditEndMonth(e.target.value)}
                        className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink focus:border-mint focus:outline-none"
                      >
                        <option value="">Sem término</option>
                        {Array.from(new Set([editEndMonth, ...editEndMonthOptions]))
                          .filter((mk) => Boolean(mk) && (!editStartMonth || mk >= editStartMonth))
                          .sort()
                          .map((mk) => (
                            <option key={mk} value={mk}>
                              {formatMonthLabel(mk)}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-bill-cat-${bill.id}`}
                      className="mb-1 block text-[11px] font-medium text-ink-secondary"
                    >
                      Categoria
                    </label>
                    <select
                      id={`edit-bill-cat-${bill.id}`}
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value as ExpenseCategory)}
                      className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink focus:border-mint focus:outline-none"
                    >
                      {(bill.kind === 'income'
                        ? (['salario', 'renda_extra'] as ExpenseCategory[])
                        : [...TOP_BILL_CATEGORIES, ...MORE_BILL_CATEGORIES]
                      ).map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_META[c].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="flex h-11 items-center gap-1 rounded-full border border-hairline bg-surface-elevated px-4 text-xs font-semibold text-ink-secondary"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveEdit(bill.id)}
                      className="flex h-11 items-center gap-1 rounded-full bg-mint px-4 text-xs font-bold text-obsidian disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {saving ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              );
            }

            const isIncomeBill = bill.kind === 'income';
            const isEnded = Boolean(bill.endMonth && monthKey > bill.endMonth);
            const periodMonths =
              bill.startMonth && bill.endMonth && bill.endMonth >= bill.startMonth
                ? countMonthsInclusive(bill.startMonth, bill.endMonth)
                : 0;
            return (
              <div
                key={bill.id}
                className={`space-y-2.5 p-4 transition ${
                  !bill.active || isEnded ? 'opacity-50' : ''
                }`}
              >
                {/* Linha 1: Título + Valor (nunca espreme) */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isIncomeBill ? 'bg-mint' : 'bg-amber-bill'
                      }`}
                    />
                    <p className="truncate text-[15px] font-semibold text-ink">{bill.title}</p>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 whitespace-nowrap text-[15px] font-bold ${
                      isIncomeBill ? 'text-mint' : 'text-ink'
                    }`}
                  >
                    {isIncomeBill ? '+' : ''}
                    {formatBRL(bill.amount, hideValues)}
                  </span>
                </div>

                {/* Período com término e total calculado automaticamente */}
                {bill.endMonth && (
                  <p className="text-[11px] text-ink-secondary">
                    {isEnded ? (
                      <span>Encerrada em {formatMonthLabel(bill.endMonth)}</span>
                    ) : periodMonths > 0 && bill.startMonth ? (
                      <span>
                        {formatMonthLabel(bill.startMonth)} → {formatMonthLabel(bill.endMonth)} •{' '}
                        {periodMonths} {periodMonths === 1 ? 'mês' : 'meses'} • Total{' '}
                        <strong className="font-mono-num text-ink">
                          {formatBRL(bill.amount * periodMonths, hideValues)}
                        </strong>
                      </span>
                    ) : (
                      <span>Até {formatMonthLabel(bill.endMonth)}</span>
                    )}
                  </p>
                )}

                {/* Linha 2: Metadados + Ações limpas */}
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-ink-secondary">
                    {isIncomeBill ? 'Entrada fixa' : cat.label} • Dia{' '}
                    {String(bill.dayOfMonth).padStart(2, '0')}
                    {bill.startMonth && bill.startMonth > monthKey
                      ? ` • A partir de ${formatMonthLabel(bill.startMonth)}`
                      : inMonth
                        ? ' • No mês'
                        : ''}
                  </p>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleBillActive(bill.id)}
                      className={`h-11 rounded-full px-3 text-[11px] font-bold ${
                        bill.active
                          ? 'border border-mint/30 bg-mint/10 text-mint'
                          : 'border border-hairline bg-surface-elevated text-ink-secondary'
                      }`}
                    >
                      {bill.active ? 'Ativa' : 'Pausada'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(bill)}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-secondary hover:text-ink"
                      aria-label={`Editar ${bill.title}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBill(bill.id)}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-muted hover:text-coral"
                      aria-label={`Excluir ${bill.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PARCELAMENTOS FUTUROS / ATIVOS (visíveis mesmo estando em outro mês!) */}
      {activeInstallments.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 px-0.5">
            <CalendarRange className="h-4 w-4 text-amber-bill" />
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Parcelas pendentes ({activeInstallments.length})
            </h3>
          </div>
          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
            {activeInstallments.map((tx) => {
              const isBusy = busyPayIds.has(tx.id);
              return (
                <div
                  key={tx.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 transition ${
                    isBusy ? 'opacity-50' : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onTogglePaid(tx.id)}
                    aria-label={`Marcar ${tx.title} como paga`}
                    className="group flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated disabled:opacity-50"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong bg-transparent transition group-hover:border-mint">
                      <Check className="h-3.5 w-3.5 text-mint opacity-0 transition group-hover:opacity-100" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpToMonth(tx.monthKey)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 py-1 text-left"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{tx.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {formatMonthLabel(tx.monthKey)} • Venc. {formatShortDate(tx.date)}
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 whitespace-nowrap text-sm font-bold text-amber-bill">
                      {formatBRL(tx.amount, hideValues)}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
