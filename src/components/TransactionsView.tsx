'use client';

import { useRef, useState } from 'react';
import { Check, Trash2, Upload, Plus } from 'lucide-react';
import { Transaction } from '../types/finance';
import { CATEGORY_META, formatBRL, formatShortDate } from '../lib/format';
import { parseC6Csv } from '../lib/csvC6';

interface TransactionsViewProps {
  transactions: Transaction[];
  onTogglePaid: (txId: string) => void;
  onDelete: (txId: string) => void;
  onImportTransactions: (txs: Transaction[]) => void;
  onOpenQuickAdd: () => void;
}

type FilterMode = 'all' | 'mandatory' | 'variable' | 'income' | 'pending';

export function TransactionsView({
  transactions,
  onTogglePaid,
  onDelete,
  onImportTransactions,
  onOpenQuickAdd,
}: TransactionsViewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = transactions.filter((t) => {
    if (filter === 'mandatory') return t.kind === 'expense' && t.isMandatory;
    if (filter === 'variable') return t.kind === 'expense' && !t.isMandatory;
    if (filter === 'income') return t.kind === 'income';
    if (filter === 'pending') return !t.isPaid;
    return true;
  });

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseC6Csv(text);
      if (parsed.length === 0) {
        setImportMsg(
          'Não encontrei linhas válidas no CSV. Verifique colunas de data, descrição e valor.'
        );
      } else {
        onImportTransactions(parsed);
        setImportMsg(`${parsed.length} lançamentos importados do CSV!`);
      }
      setTimeout(() => setImportMsg(null), 4000);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-secondary">
          {transactions.length} registro{transactions.length === 1 ? '' : 's'} neste mês
        </p>

        <div className="flex items-center gap-2">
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
            className="flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-elevated"
          >
            <Upload className="h-3.5 w-3.5 text-ink-secondary" />
            CSV C6
          </button>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="flex h-11 items-center gap-1 rounded-full bg-mint px-4 text-xs font-bold text-obsidian"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Novo
          </button>
        </div>
      </div>

      {importMsg && (
        <div className="rounded-2xl border border-mint/30 bg-mint/10 px-3.5 py-2.5 text-xs font-medium text-mint">
          {importMsg}
        </div>
      )}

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
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(tx.id)}
                    className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-surface-elevated"
                    aria-label={tx.isPaid ? `Marcar ${tx.title} como pendente` : `Marcar ${tx.title} como pago`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        tx.isPaid ? 'border-mint bg-mint text-obsidian' : 'border-hairline-strong'
                      }`}
                    >
                      {tx.isPaid && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                  <div className="min-w-0">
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
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <span
                    className={`font-mono-num text-sm font-semibold ${
                      tx.kind === 'income' ? 'text-mint' : 'text-ink'
                    }`}
                  >
                    {tx.kind === 'income' ? '+' : '-'}
                    {formatBRL(tx.amount)}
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
