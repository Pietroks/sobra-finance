'use client';

import { useMemo, useState } from 'react';
import { CreditCard, Landmark, RefreshCw } from 'lucide-react';
import { BankState, ExpenseCategory, InvestmentItem, Transaction } from '../types/finance';
import { CATEGORY_META, formatBRL, getTodayISO } from '../lib/format';
import { bankDataLabel } from '../hooks/useBankActions';

const REVIEW_CATEGORIES: ExpenseCategory[] = [
  'alimentacao',
  'transporte',
  'lazer',
  'saude',
  'assinaturas',
  'contas',
  'educacao',
  'moradia',
  'outros',
];

interface BankSyncCardProps {
  bank: BankState;
  transactions: Transaction[];
  investments: InvestmentItem[];
  estimatedValue: (inv: InvestmentItem) => number;
  hideValues: boolean;
  onSync: () => Promise<string | null>;
  onSetCategory: (txId: string, category: ExpenseCategory) => Promise<boolean>;
  onLinkInvestment: (bankId: string, investmentId: string | null) => Promise<string | null>;
}

function timeAgo(iso: string | null): string {
  if (!iso) return 'ainda não sincronizado';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.round(h / 24)} dias`;
}

const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function BankSyncCard({
  bank,
  transactions,
  investments,
  estimatedValue,
  hideValues,
  onSync,
  onSetCategory,
  onLinkInvestment,
}: BankSyncCardProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showCard, setShowCard] = useState(false);
  const [showInv, setShowInv] = useState(false);
  const snap = bank.snapshot;
  const card = snap?.cards[0];
  const today = getTodayISO();

  const toReview = useMemo(
    () => transactions.filter((t) => t.needsReview).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [transactions]
  );

  // Lançado à mão, já passou alguns dias e não apareceu no extrato do banco
  const notInBank = useMemo(() => {
    if (!bank.syncFrom || !bank.lastSyncAt) return [];
    const limit = new Date(Date.parse(`${today}T12:00:00Z`) - 4 * 864e5).toISOString().slice(0, 10);
    return transactions.filter(
      (t) =>
        t.isPaid &&
        !t.bankTxId &&
        t.source !== 'pluggy' &&
        t.date >= (bank.syncFrom as string) &&
        t.date <= limit
    );
  }, [transactions, bank.syncFrom, bank.lastSyncAt, today]);

  const appInvestTotal = investments.reduce((s, i) => s + estimatedValue(i), 0);
  const bankInvestTotal = snap?.investments.reduce((s, i) => s + i.net, 0) ?? 0;
  // Investimentos com saldo no banco (os zerados são aplicações já resgatadas)
  const activeBankInv = snap?.investments.filter((i) => i.net > 0 && i.id) ?? [];
  const linkedTo = (bankId: string) => investments.find((inv) => inv.bankInvestmentIds?.includes(bankId))?.id ?? '';
  const unlinkedCount = activeBankInv.filter((i) => !linkedTo(i.id)).length;

  async function link(bankId: string, investmentId: string) {
    setBusy(true);
    setMessage(await onLinkInvestment(bankId, investmentId || null));
    setBusy(false);
  }

  async function sync() {
    setBusy(true);
    setMessage(null);
    const msg = await onSync();
    setMessage(msg);
    setBusy(false);
  }

  const usedPct = card && card.limit > 0 ? Math.min(100, (card.used / card.limit) * 100) : 0;

  return (
    <section className="rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mint/15 text-mint">
            <Landmark className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">Banco conectado</p>
            <p className="text-[11px] text-ink-secondary">Sincronizado {timeAgo(bank.lastSyncAt)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={sync}
          disabled={busy}
          className="flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface-elevated px-3.5 text-xs font-bold text-ink disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          {busy ? 'Sincronizando...' : 'Sincronizar'}
        </button>
      </div>
      {message && <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">{message}</p>}
      {snap?.itemStatus && snap.itemStatus !== 'UPDATED' && snap.itemStatus !== 'UPDATING' && (
        <p className="mt-2 rounded-xl border border-coral/40 bg-coral/10 p-2.5 text-[11px] leading-relaxed text-ink">
          A conexão com o banco precisa de atenção (status: {snap.itemStatus}). Abra o Pluggy Passport e reconecte o C6.
        </p>
      )}
      {snap?.itemUpdatedAt && (
        <p className="mt-1 text-[10px] text-ink-muted">
          Dados do banco de {bankDataLabel(snap.itemUpdatedAt)}. O C6 manda dados novos 1x por dia, por volta das 20h; o app busca sozinho.
        </p>
      )}

      {card && (
        <button
          type="button"
          onClick={() => setShowCard((v) => !v)}
          className="mt-3 block w-full rounded-xl bg-surface-elevated p-3 text-left"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-ink">
              <CreditCard className="h-3.5 w-3.5" /> Cartão: {formatBRL(card.used, hideValues)} usados
            </span>
            <span className="text-ink-secondary">de {formatBRL(card.limit, hideValues)}</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-obsidian">
            <div
              className={`h-full rounded-full ${usedPct >= 95 ? 'bg-coral' : usedPct >= 75 ? 'bg-amber-bill' : 'bg-mint'}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-ink-secondary">
            Livre: {formatBRL(card.available, hideValues)}
            {card.closedBill
              ? ` • fatura fechada ${formatBRL(card.closedBill.total, hideValues)}, vence ${shortDate(card.closedBill.dueDate)}`
              : ''}
            {card.recent.length > 0 ? ` • ${showCard ? 'esconder' : 'ver'} compras` : ''}
          </p>
          {showCard && card.recent.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-hairline pt-2 text-[11px]">
              {card.recent.slice(0, 25).map((t, i) => (
                <li key={`${t.date}-${i}`} className="flex justify-between gap-3">
                  <span className="truncate text-ink">
                    {t.title} <span className="text-ink-muted">• {shortDate(t.date)}</span>
                  </span>
                  <span className="font-mono-num shrink-0 text-ink-secondary">{formatBRL(t.amount, hideValues)}</span>
                </li>
              ))}
            </ul>
          )}
        </button>
      )}

      {toReview.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-bill/40 bg-amber-bill/10 p-3">
          <p className="text-xs font-bold text-ink">A classificar ({toReview.length})</p>
          <p className="text-[11px] text-ink-secondary">
            O banco não diz onde foi a compra no débito. Escolha a categoria:
          </p>
          <ul className="mt-2 space-y-2">
            {toReview.slice(0, 8).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-xs text-ink">
                  <span className="block truncate">{t.title}</span>
                  <span className="text-[11px] text-ink-muted">
                    {shortDate(t.date)} • {formatBRL(t.amount, hideValues)}
                  </span>
                </span>
                <select
                  aria-label={`Categoria de ${t.title} de ${shortDate(t.date)}`}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) void onSetCategory(t.id, e.target.value as ExpenseCategory);
                  }}
                  className="h-11 shrink-0 rounded-full border border-hairline bg-surface px-3 text-xs text-ink"
                >
                  <option value="" disabled>
                    Categoria
                  </option>
                  {REVIEW_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_META[c].label}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notInBank.length > 0 && (
        <div className="mt-3 rounded-xl border border-hairline p-3">
          <p className="text-xs font-bold text-ink">Não apareceu no extrato ({notInBank.length})</p>
          <p className="text-[11px] text-ink-secondary">
            Lançados aqui há mais de 4 dias, mas o banco não mostra. Confira se o valor ou a data estão certos.
          </p>
          <ul className="mt-1.5 space-y-1 text-[11px]">
            {notInBank.slice(0, 6).map((t) => (
              <li key={t.id} className="flex justify-between gap-3">
                <span className="truncate text-ink">
                  {t.title} <span className="text-ink-muted">• {shortDate(t.date)}</span>
                </span>
                <span className="font-mono-num shrink-0">{formatBRL(t.amount, hideValues)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {snap && snap.investments.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowInv((v) => !v)}
            className="flex min-h-[44px] w-full items-center justify-between text-xs"
          >
            <span className="font-semibold text-ink">
              Investimentos no banco: {formatBRL(bankInvestTotal, hideValues)}
              {unlinkedCount > 0 && <span className="ml-1.5 text-amber-bill">• {unlinkedCount} sem ligar</span>}
            </span>
            <span className="text-ink-secondary">no app: {formatBRL(appInvestTotal, hideValues)}</span>
          </button>
          {showInv && (
            <div className="space-y-2 text-[11px]">
              <p className="text-ink-muted">
                Ligue cada aplicação do banco ao investimento do app. Na sincronização, o valor do app passa a ser a soma
                líquida (já sem IR) das aplicações ligadas.
              </p>
              <ul className="space-y-2">
                {activeBankInv.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{i.name}</span>
                      <span className="text-ink-muted">
                        {formatBRL(i.net, hideValues)}
                        {i.applied ? ` • aplicado ${formatBRL(i.applied, hideValues)}` : ''}
                        {i.rate ? ` • ${i.rate}% CDI` : ''}
                      </span>
                    </span>
                    <select
                      aria-label={`Ligar ${i.name} de ${formatBRL(i.net)} a um investimento do app`}
                      value={linkedTo(i.id)}
                      disabled={busy}
                      onChange={(e) => void link(i.id, e.target.value)}
                      className="h-11 max-w-[45%] shrink-0 rounded-full border border-hairline bg-surface px-3 text-xs text-ink"
                    >
                      <option value="">Não ligar</option>
                      {investments.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.name}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
