'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import { Transaction } from '../types/finance';
import { formatBRL, formatShortDate } from '../lib/format';
import { CsvParseResult, splitDuplicates } from '../lib/csvC6';

interface ImportPreviewProps {
  result: CsvParseResult;
  existing: Transaction[];
  hasCardBill: boolean;
  onCancel: () => void;
  onConfirm: (txs: Transaction[]) => Promise<boolean>;
}

/** Mostra o que será importado antes de gravar: dá para tirar linhas e trocar gasto/entrada. */
export function ImportPreview({
  result,
  existing,
  hasCardBill,
  onCancel,
  onConfirm,
}: ImportPreviewProps) {
  const { fresh, duplicated } = useMemo(
    () => splitDuplicates(existing, result.transactions),
    [existing, result]
  );
  const [rows, setRows] = useState<Transaction[]>(fresh);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const selected = rows.filter((r) => !excluded.has(r.id));
  const total = (kind: Transaction['kind']) =>
    selected.filter((r) => r.kind === kind).reduce((s, r) => s + r.amount, 0);
  const isInvoice = result.kind === 'fatura';

  const flip = (r: Transaction): Transaction => {
    const kind = r.kind === 'income' ? 'expense' : 'income';
    return { ...r, kind, category: kind === 'income' ? 'renda_extra' : 'outros' };
  };

  function toggle(id: string) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function confirm() {
    if (saving || selected.length === 0) return;
    setSaving(true);
    setFailed(false);
    const ok = await onConfirm(selected);
    setSaving(false);
    if (!ok) setFailed(true);
  }

  return (
    <section
      aria-label="Conferir importação"
      className="space-y-3 rounded-2xl border border-mint/40 bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">Confira antes de importar</h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {isInvoice ? 'Fatura de cartão' : result.kind === 'extrato' ? 'Extrato da conta' : 'CSV'}{' '}
            • {fresh.length} {fresh.length === 1 ? 'novo' : 'novos'}
            {duplicated.length > 0 && ` • ${duplicated.length} já cadastrados`}
            {result.ignored > 0 &&
              ` • ${result.ignored} ${result.ignored === 1 ? 'linha ignorada' : 'linhas ignoradas'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          aria-label="Cancelar importação"
          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isInvoice && hasCardBill && (
        <p className="flex gap-2 rounded-xl border border-amber-bill/40 bg-amber-bill/10 px-3 py-2.5 text-xs leading-relaxed text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-bill" aria-hidden="true" />
          <span>
            Você já tem a fatura do cartão como conta fixa. Importar as compras também conta o mesmo
            gasto duas vezes.
          </span>
        </p>
      )}
      {result.signUncertain && (
        <div className="space-y-2 rounded-xl border border-amber-bill/40 bg-amber-bill/10 px-3 py-2.5 text-xs leading-relaxed text-ink">
          <p>Este CSV não diz o que é gasto e o que é entrada. Considerei tudo como gasto.</p>
          <button
            type="button"
            onClick={() => setRows((prev) => prev.map(flip))}
            className="h-11 rounded-full border border-hairline bg-surface-elevated px-4 text-xs font-bold text-ink"
          >
            Inverter todos
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="py-3 text-center text-xs text-ink-secondary">
          Todos os lançamentos deste arquivo já estavam cadastrados.
        </p>
      ) : (
        <ul className="max-h-80 divide-y divide-hairline overflow-y-auto rounded-xl border border-hairline bg-obsidian">
          {rows.map((r) => {
            const off = excluded.has(r.id);
            const isIncome = r.kind === 'income';
            return (
              <li key={r.id} className={`flex items-center gap-1 pr-1 ${off ? 'opacity-45' : ''}`}>
                <label className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 pl-3">
                  <input
                    type="checkbox"
                    checked={!off}
                    onChange={() => toggle(r.id)}
                    aria-label={`Importar ${r.title}`}
                    className="h-4 w-4 shrink-0 accent-mint"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-ink">{r.title}</span>
                    <span className="font-mono-num text-[11px] text-ink-secondary">
                      {formatShortDate(r.date)}/{r.date.slice(0, 4)}
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.map((x) => (x.id === r.id ? flip(x) : x)))}
                  aria-label={`${r.title}: ${isIncome ? 'entrada' : 'gasto'}. Toque para trocar`}
                  className={`font-mono-num flex h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-bold ${
                    isIncome ? 'text-mint' : 'text-coral'
                  }`}
                >
                  {isIncome ? (
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  )}
                  {isIncome ? '+' : '-'}
                  {formatBRL(r.amount)}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {rows.length > 0 && (
        <>
          <p className="text-[11px] text-ink-secondary">
            Toque no valor para trocar entre gasto e entrada. Gastos:{' '}
            <strong className="font-mono-num text-ink">{formatBRL(total('expense'))}</strong> •
            Entradas: <strong className="font-mono-num text-ink">{formatBRL(total('income'))}</strong>
          </p>
          {failed && (
            <p role="alert" className="text-xs font-semibold text-coral">
              Não foi possível importar. Nenhum lançamento foi salvo; tente novamente.
            </p>
          )}
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={saving || selected.length === 0}
            className="h-12 w-full rounded-full bg-mint text-sm font-bold text-obsidian disabled:opacity-60"
          >
            {saving
              ? 'Importando...'
              : `Importar ${selected.length} ${selected.length === 1 ? 'lançamento' : 'lançamentos'}`}
          </button>
        </>
      )}
    </section>
  );
}
