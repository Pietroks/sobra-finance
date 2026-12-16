'use client';

import { useRef, useState } from 'react';
import { CheckCircle2, Circle, Trash2, Upload, Plus } from 'lucide-react';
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
        setImportMsg('Não encontrei linhas válidas no CSV. Verifique se há colunas de data, descrição e valor.');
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
    <div className="space-y-4 pb-28">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Lançamentos do Mês</h2>
          <p className="text-xs text-slate-400">
            {transactions.length} registro{transactions.length === 1 ? '' : 's'} neste mês
          </p>
        </div>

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
            className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            CSV C6
          </button>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950"
          >
            <Plus className="h-4 w-4" />
            Novo
          </button>
        </div>
      </div>

      {importMsg && (
        <div className="rounded-2xl bg-sky-500/15 px-3.5 py-2.5 text-xs font-medium text-sky-200 ring-1 ring-sky-500/30">
          {importMsg}
        </div>
      )}

      {/* Filtros */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Todos'],
            ['mandatory', 'Obrigatórios'],
            ['variable', 'Gastos Diários'],
            ['income', 'Entradas'],
            ['pending', 'Pendentes'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === key
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 ring-1 ring-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-800 bg-[#101726] p-8 text-center">
          <p className="text-sm font-semibold text-slate-300">Nenhum lançamento encontrado</p>
          <p className="mt-1 text-xs text-slate-500">
            Toque em "+ Novo" para registrar um gasto diário, mensalidade ou entrada.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((tx) => {
            const cat = CATEGORY_META[tx.category];
            return (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#101726] px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(tx.id)}
                    className="shrink-0 text-slate-400 transition hover:text-emerald-400"
                    title={tx.isPaid ? 'Marcar como pendente' : 'Marcar como pago'}
                  >
                    {tx.isPaid ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p
                        className={`truncate text-sm font-semibold ${
                          tx.isPaid ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {tx.title}
                      </p>
                      {tx.isMandatory && (
                        <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Obrig.
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {cat.label} • {formatShortDate(tx.date)} •{' '}
                      {tx.isPaid ? 'Pago' : 'Pendente'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={`font-mono-num text-sm font-bold ${
                      tx.kind === 'income' ? 'text-emerald-400' : 'text-rose-300'
                    }`}
                  >
                    {tx.kind === 'income' ? '+' : '-'}
                    {formatBRL(tx.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(tx.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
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
