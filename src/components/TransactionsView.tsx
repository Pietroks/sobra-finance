'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, Search, Trash2, Upload } from 'lucide-react';
import { Transaction } from '../types/finance';
import { CATEGORY_META, formatBRL, formatShortDate } from '../lib/format';
import { parseC6Csv } from '../lib/csvC6';

export type TransactionFilterMode = 'all' | 'mandatory' | 'variable' | 'income' | 'pending';

interface TransactionsViewProps {
  transactions: Transaction[];
  initialFilter?: TransactionFilterMode;
  hideValues: boolean;
  onTogglePaid: (txId: string) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (txId: string) => void;
  onImportTransactions: (txs: Transaction[]) => Promise<boolean>;
}

export function TransactionsView({
  transactions,
  initialFilter = 'all',
  hideValues,
  onTogglePaid,
  onEdit,
  onDelete,
  onImportTransactions,
}: TransactionsViewProps) {
  const [filter, setFilter] = useState<TransactionFilterMode>(initialFilter);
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

  const filtered = transactions.filter((t) => {
    if (filter === 'mandatory' && !(t.kind === 'expense' && t.isMandatory)) return false;
    if (filter === 'variable' && !(t.kind === 'expense' && !t.isMandatory)) return false;
    if (filter === 'income' && t.kind !== 'income') return false;
    if (filter === 'pending' && t.isPaid) return false;
    if (normalizedQuery) {
      const catLabel = CATEGORY_META[t.category]?.label.toLowerCase() ?? '';
      return (
        t.title.toLowerCase().includes(normalizedQuery) || catLabel.includes(normalizedQuery)
      );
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
        const ok = await onImportTransactions(parsed);
        setImportFeedback(
          ok
            ? { text: `${parsed.length} lançamentos importados do CSV!`, isError: false }
            : { text: 'Falha ao importar os lançamentos. Tente novamente.', isError: true }
        );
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
          aria-label="Importar arquivo CSV do C6 Bank"
          onChange={handleCsvUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-elevated"
        >
          <Upload className="h-3.5 w-3.5 text-ink-secondary" />
          CSV C6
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

      {/* Filtros (4 grupos principais) */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Todos'],
            ['mandatory', 'Obrigatórias'],
            ['variable', 'Livres'],
            ['income', 'Entradas'],
            ['pending', 'Pendentes'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition ${
              filter === key
                ? 'bg-ink text-obsidian'
                : 'border border-hairline bg-surface text-ink-secondary hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">Nenhum lançamento encontrado</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Toque no botão + na barra inferior para registrar um gasto ou entrada.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
          {filtered.map((tx) => {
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
                    className="min-w-0 text-left"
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
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">
                      {cat.label} • {formatShortDate(tx.date)} • {tx.isPaid ? 'Pago' : 'Pendente'}
                    </p>
                  </button>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <span
                    className={`font-mono-num mr-1 text-sm font-semibold ${
                      tx.kind === 'income' ? 'text-mint' : 'text-ink'
                    }`}
                  >
                    {tx.kind === 'income' ? '+' : '-'}
                    {formatBRL(tx.amount, hideValues)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEdit(tx)}
                    className="flex h-11 w-10 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-elevated hover:text-ink"
                    aria-label={`Editar ${tx.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(tx.id)}
                    className="flex h-11 w-10 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-elevated hover:text-coral"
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
