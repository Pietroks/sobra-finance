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
        setImportMsg('Não encontrei linhas válidas no CSV. Verifique colunas de data, descrição e valor.');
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
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-[#8A94A6]">
          {transactions.length} registro{transactions.length === 1 ? '' : 's'} neste mês
        </p>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-9 items-center gap-1.5 rounded-full border border-[#1F2430] bg-[#0D0F14] px-3 text-xs font-semibold text-[#F8FAFC] hover:bg-[#14171F]"
          >
            <Upload className="h-3.5 w-3.5 text-[#8A94A6]" />
            CSV C6
          </button>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="flex h-9 items-center gap-1 rounded-full bg-[#2CE5A7] px-3.5 text-xs font-bold text-[#060709]"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Novo
          </button>
        </div>
      </div>

      {importMsg && (
        <div className="rounded-2xl border border-[#2CE5A7]/30 bg-[#2CE5A7]/10 px-3.5 py-2.5 text-xs font-medium text-[#2CE5A7]">
          {importMsg}
        </div>
      )}

      {/* Filtros */}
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
            onClick={() => setFilter(key)}
            className={`h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
              filter === key
                ? 'bg-[#F8FAFC] text-[#060709]'
                : 'border border-[#1F2430] bg-[#0D0F14] text-[#8A94A6] hover:text-[#F8FAFC]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Lista agrupada */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-8 text-center">
          <p className="text-sm font-semibold text-[#F8FAFC]">Nenhum lançamento encontrado</p>
          <p className="mt-1 text-xs text-[#8A94A6]">
            Toque no botão + na barra inferior para registrar um gasto ou entrada.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#1F2430] overflow-hidden rounded-2xl border border-[#1F2430] bg-[#0D0F14]">
          {filtered.map((tx) => {
            const cat = CATEGORY_META[tx.category];
            return (
              <div key={tx.id} className="flex items-center justify-between gap-2 px-3 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(tx.id)}
                    className="flex h-11 w-11 -ml-1 shrink-0 items-center justify-center rounded-full transition hover:bg-[#14171F]"
                    aria-label={tx.isPaid ? 'Marcar como pendente' : 'Marcar como pago'}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        tx.isPaid
                          ? 'border-[#2CE5A7] bg-[#2CE5A7] text-[#060709]'
                          : 'border-[#333B4D]'
                      }`}
                    >
                      {tx.isPaid && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-[#F8FAFC]">{tx.title}</p>
                      {tx.isMandatory && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5B942]" title="Obrigatória" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#8A94A6]">
                      {cat.label} • {formatShortDate(tx.date)} • {tx.isPaid ? 'Pago' : 'Pendente'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <span
                    className={`font-mono-num text-sm font-semibold ${
                      tx.kind === 'income' ? 'text-[#2CE5A7]' : 'text-[#F8FAFC]'
                    }`}
                  >
                    {tx.kind === 'income' ? '+' : '-'}
                    {formatBRL(tx.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(tx.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#5B6475] transition hover:bg-[#14171F] hover:text-[#F26D6D]"
                    aria-label="Excluir lançamento"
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
