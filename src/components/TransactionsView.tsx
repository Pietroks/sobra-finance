'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Search, Trash2, Upload } from 'lucide-react';
import { RecurringBill, Transaction } from '../types/finance';
import { CATEGORY_META, formatBRL, formatShortDate } from '../lib/format';
import { parseC6Csv } from '../lib/csvC6';

export type TransactionFilterMode = 'all' | 'mandatory' | 'variable' | 'income';

interface TransactionsViewProps {
  transactions: Transaction[];
  unmaterializedBills: RecurringBill[];
  monthKey: string;
  initialFilter?: TransactionFilterMode;
  hideValues: boolean;
  onTogglePaid: (txId: string) => void;
  onPayRecurringBill: (bill: RecurringBill) => void;
  onManageBills: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (txId: string) => void;
  onImportTransactions: (txs: Transaction[]) => Promise<{ added: number; skipped: number } | null>;
}

type UnifiedMovementItem =
  | { itemType: 'tx'; id: string; date: string; tx: Transaction }
  | { itemType: 'bill'; id: string; date: string; bill: RecurringBill };

export function TransactionsView({
  transactions,
  unmaterializedBills,
  monthKey,
  initialFilter = 'all',
  hideValues,
  onTogglePaid,
  onPayRecurringBill,
  onManageBills,
  onEdit,
  onDelete,
  onImportTransactions,
}: TransactionsViewProps) {
  const [filter, setFilter] = useState<TransactionFilterMode>(initialFilter);
  const [onlyPending, setOnlyPending] = useState(false);
  const [query, setQuery] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const normalizedQuery = query.trim().toLowerCase();

  const allItems: UnifiedMovementItem[] = [
    ...transactions.map((tx) => ({
      itemType: 'tx' as const,
      id: tx.id,
      date: tx.date,
      tx,
    })),
    ...unmaterializedBills.map((bill) => {
      const dayStr = String(Math.min(bill.dayOfMonth, 28)).padStart(2, '0');
      return {
        itemType: 'bill' as const,
        id: `bill_${bill.id}`,
        date: `${monthKey}-${dayStr}`,
        bill,
      };
    }),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const filtered = allItems.filter((item) => {
    const kind = item.itemType === 'tx' ? item.tx.kind : item.bill.kind;
    const isMandatory = item.itemType === 'tx' ? item.tx.isMandatory : item.bill.isMandatory;
    const isPaid = item.itemType === 'tx' ? item.tx.isPaid : false;
    const title = item.itemType === 'tx' ? item.tx.title : item.bill.title;
    const category = item.itemType === 'tx' ? item.tx.category : item.bill.category;

    if (filter === 'mandatory' && !(kind === 'expense' && isMandatory)) return false;
    if (filter === 'variable' && !(kind === 'expense' && !isMandatory)) return false;
    if (filter === 'income' && kind !== 'income') return false;
    if (onlyPending && isPaid) return false;
    if (normalizedQuery) {
      const catLabel = CATEGORY_META[category]?.label.toLowerCase() ?? '';
      return title.toLowerCase().includes(normalizedQuery) || catLabel.includes(normalizedQuery);
    }
    return true;
  });

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      const parsed = parseC6Csv(text);
      if (parsed.length === 0) {
        setImportFeedback({
          text: 'Não encontrei lançamentos válidos no CSV. Exporte o extrato com data, descrição e valor.',
          isError: true,
        });
      } else {
        const res = await onImportTransactions(parsed);
        if (!res) {
          setImportFeedback({
            text: 'Falha ao importar os lançamentos. Tente novamente.',
            isError: true,
          });
        } else if (res.added === 0 && res.skipped > 0) {
          setImportFeedback({
            text: `Todos os ${res.skipped} lançamentos do CSV já estavam cadastrados (nenhum duplicado criado).`,
            isError: false,
          });
        } else {
          const skipText = res.skipped > 0 ? ` (${res.skipped} duplicados ignorados)` : '';
          setImportFeedback({
            text: `${res.added} lançamento${res.added > 1 ? 's' : ''} importado${res.added > 1 ? 's' : ''}${skipText}!`,
            isError: false,
          });
        }
      }
      setTimeout(() => setImportFeedback(null), 5000);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      {/* Busca + Importar CSV C6 */}
      <div className="flex items-center gap-2">
        <div className="flex h-11 flex-1 items-center gap-2 rounded-full border border-hairline bg-surface px-3.5 transition focus-within:border-mint">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar lançamentos"
            placeholder="Buscar lançamento..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
          />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          aria-label="Importar extrato ou fatura CSV"
          onChange={handleCsvUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-elevated"
        >
          <Upload className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
          Importar CSV
        </button>
      </div>

      {importFeedback && (
        <div
          role={importFeedback.isError ? 'alert' : 'status'}
          className={`rounded-2xl border px-3.5 py-2.5 text-xs font-medium ${
            importFeedback.isError
              ? 'border-coral/35 bg-coral/10 text-coral'
              : 'border-mint/30 bg-mint/10 text-mint'
          }`}
        >
          {importFeedback.text}
        </div>
      )}

      {/* Filtros: exatamente 4 categorias + toggle "Só pendentes" */}
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              ['all', 'Todos'],
              ['mandatory', 'Obrig.'],
              ['variable', 'Livres'],
              ['income', 'Entradas'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`h-11 whitespace-nowrap rounded-full px-1 text-[11px] font-semibold transition sm:text-xs ${
                filter === key
                  ? 'bg-ink text-obsidian'
                  : 'border border-hairline bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label
          htmlFor="tx-only-pending"
          className="inline-flex min-h-[44px] items-center gap-2 px-1 text-xs font-medium text-ink-secondary"
        >
          <input
            id="tx-only-pending"
            type="checkbox"
            checked={onlyPending}
            onChange={(e) => setOnlyPending(e.target.checked)}
            className="h-4 w-4 accent-amber-bill"
          />
          Mostrar apenas pendentes
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          {allItems.length > 0 && (filter !== 'all' || onlyPending || normalizedQuery) ? (
            <>
              <p className="text-sm font-semibold text-ink">
                Nenhum lançamento com esses filtros
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setOnlyPending(false);
                  setQuery('');
                }}
                className="mt-3 inline-flex h-11 items-center rounded-full bg-surface-elevated px-4 text-xs font-bold text-mint border border-hairline"
              >
                Limpar filtros
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">Nenhum lançamento neste mês</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Toque no botão + na barra inferior para registrar um gasto ou entrada.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
          {filtered.map((item) => {
            if (item.itemType === 'bill') {
              const bill = item.bill;
              const cat = CATEGORY_META[bill.category];
              return (
                <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPayRecurringBill(bill)}
                      className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                      aria-label={
                        bill.kind === 'income'
                          ? `Marcar ${bill.title} como recebido`
                          : `Marcar ${bill.title} como pago`
                      }
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-hairline-strong transition hover:border-mint" />
                    </button>

                    <button
                      type="button"
                      onClick={onManageBills}
                      className="min-w-0 flex-1 text-left"
                      title="Gerenciar conta fixa"
                    >
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-ink">{bill.title}</p>
                        {bill.kind === 'expense' && bill.isMandatory && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-bill"
                            title="Obrigatória"
                          />
                        )}
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-ink-secondary">
                        {cat.label} • Dia {String(bill.dayOfMonth).padStart(2, '0')} •{' '}
                        {bill.kind === 'income' ? 'Fixa a receber' : 'Fixa pendente'}
                        {bill.kind === 'expense' && bill.isMandatory ? ' • Obrigatória' : ''}
                      </p>
                    </button>
                  </div>

                  <span
                    className={`font-mono-num shrink-0 whitespace-nowrap pr-2 text-sm font-semibold ${
                      bill.kind === 'income' ? 'text-mint' : 'text-coral'
                    }`}
                  >
                    {bill.kind === 'income' ? '+' : '-'}
                    {formatBRL(bill.amount, hideValues)}
                  </span>
                </div>
              );
            }

            const tx = item.tx;
            const cat = CATEGORY_META[tx.category];
            return (
              <div key={tx.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(tx.id)}
                    className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                    aria-label={
                      tx.isPaid
                        ? `Marcar ${tx.title} como pendente`
                        : `Marcar ${tx.title} como pago`
                    }
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        tx.isPaid ? 'border-mint bg-mint text-obsidian' : 'border-hairline-strong'
                      }`}
                    >
                      {tx.isPaid && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(tx)}
                    className="min-w-0 flex-1 text-left"
                    title="Toque para editar"
                  >
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-ink">{tx.title}</p>
                      {tx.isMandatory && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-bill"
                          title="Obrigatória"
                        />
                      )}
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-ink-secondary">
                      {cat.label} • {formatShortDate(tx.date)} •{' '}
                      {tx.kind === 'income'
                        ? tx.isPaid
                          ? 'Recebido'
                          : 'A receber'
                        : tx.isPaid
                          ? 'Pago'
                          : 'Pendente'}
                      {tx.kind === 'expense' && tx.isMandatory ? ' • Obrigatória' : ''}
                    </p>
                  </button>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`font-mono-num whitespace-nowrap text-sm font-semibold ${
                      tx.kind === 'income'
                        ? 'text-mint' // entrou dinheiro
                        : tx.category === 'investimento' || tx.notes?.startsWith('cofrinho:')
                          ? 'text-amber-bill' // saiu para investimento, cofrinho ou meta
                          : 'text-coral' // saiu dinheiro
                    }`}
                  >
                    {tx.kind === 'income' ? '+' : '-'}
                    {formatBRL(tx.amount, hideValues)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(tx.id)}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-elevated hover:text-coral"
                    aria-label={`Excluir ${tx.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
