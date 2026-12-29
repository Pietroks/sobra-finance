'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, ChevronDown, Gift, HeartPulse, PiggyBank, X } from 'lucide-react';
import { FinanceState } from '../types/finance';
import { MonthlySummary } from '../lib/financeMath';
import { CATEGORY_META, formatBRL, formatMonthLabel, getMonthKey, getTodayISO } from '../lib/format';
import {
  computeMonthClosing,
  findUnallocatedExtraIncome,
  FinancialHealth,
  previousMonthKey,
} from '../lib/health';

function readLS(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeLS(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignora
  }
}

const roundTo10 = (v: number) => Math.max(0, Math.round(v / 10) * 10);

interface HomeInsightsProps {
  state: FinanceState;
  summary: MonthlySummary;
  health: FinancialHealth | null;
  hideValues: boolean;
  onSaveToReserve: (amount: number) => Promise<boolean>;
}

export function HomeInsights({ state, summary, health, hideValues, onSaveToReserve }: HomeInsightsProps) {
  const monthKey = getMonthKey();
  const today = getTodayISO();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [showHealth, setShowHealth] = useState(false);
  const [paySelfStr, setPaySelfStr] = useState('');

  useEffect(() => {
    const keys = ['payself', 'closing', 'extra'];
    const found = new Set<string>();
    for (const k of keys) {
      const raw = readLS(`sobra-dismiss-${k}`);
      if (raw) raw.split(',').forEach((v) => found.add(`${k}:${v}`));
    }
    setDismissed(found);
    setPaySelfStr(readLS('sobra-payself-amount') ?? '');
    setReady(true);
  }, []);

  function dismiss(kind: 'payself' | 'closing' | 'extra', id: string) {
    const next = new Set(dismissed);
    next.add(`${kind}:${id}`);
    setDismissed(next);
    const ids = [...next].filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
    writeLS(`sobra-dismiss-${kind}`, ids.slice(-30).join(','));
  }

  const monthTxs = useMemo(
    () => state.transactions.filter((t) => t.monthKey === monthKey),
    [state.transactions, monthKey]
  );

  // ---- Pague-se primeiro ----
  const salaryReceived = monthTxs.some(
    (t) => t.kind === 'income' && t.isPaid && t.category === 'salario' && t.frequency === 'recurring'
  );
  const savedThisMonth = monthTxs.some((t) => t.category === 'investimento' && t.kind === 'expense');
  const suggestedPaySelf = health
    ? roundTo10(Math.min(health.income * 0.2, Math.max(health.surplus, 0)))
    : 0;
  const paySelfAmount = Number(paySelfStr.replace(/\D/g, '')) || suggestedPaySelf;
  const goalsMonthly = state.investments.reduce((s, i) => s + (i.monthlyGoal ?? 0), 0);
  const showPaySelf =
    ready && salaryReceived && !savedThisMonth && !dismissed.has(`payself:${monthKey}`) && paySelfAmount > 0;

  // ---- Dinheiro extra ----
  const extra = useMemo(
    () => findUnallocatedExtraIncome(state.transactions, today).filter((t) => !dismissed.has(`extra:${t.id}`)),
    [state.transactions, today, dismissed]
  );
  const extraTx = ready ? extra[0] : undefined;
  const hasDebt = (health?.debtTotal ?? 0) > 0;
  const extraSplit = extraTx
    ? hasDebt
      ? { reserve: roundTo10(extraTx.amount * 0.5), debt: roundTo10(extraTx.amount * 0.3), free: 0 }
      : { reserve: roundTo10(extraTx.amount * 0.8), debt: 0, free: 0 }
    : null;
  if (extraTx && extraSplit) extraSplit.free = Math.max(0, extraTx.amount - extraSplit.reserve - extraSplit.debt);

  // ---- Fechamento do mês anterior (dias 1 a 10) ----
  const prevMonth = previousMonthKey(monthKey);
  const dayOfMonth = Number(today.slice(8, 10));
  const closing = useMemo(
    () => computeMonthClosing(state.transactions, prevMonth),
    [state.transactions, prevMonth]
  );
  const showClosing =
    ready &&
    dayOfMonth <= 10 &&
    (closing.income > 0 || closing.spent > 0) &&
    (!state.balanceMonth || prevMonth >= state.balanceMonth) &&
    !dismissed.has(`closing:${prevMonth}`);

  async function save(amount: number, after: () => void) {
    if (busy) return;
    setBusy(true);
    const ok = await onSaveToReserve(amount);
    setBusy(false);
    if (ok) after();
  }

  const variablePct =
    health && health.income > 0 ? Math.round((health.variable / health.income) * 100) : 0;
  const leftPct = Math.max(0, 100 - (health?.commitmentPct ?? 0) - variablePct);

  const scoreColor =
    !health || health.score < 40 ? 'text-coral' : health.score < 70 ? 'text-amber-bill' : 'text-mint';
  const barColor =
    !health || health.score < 40 ? 'bg-coral' : health.score < 70 ? 'bg-amber-bill' : 'bg-mint';

  return (
    <div className="space-y-3">
      {/* PAGUE-SE PRIMEIRO */}
      {showPaySelf && (
        <section className="rounded-2xl border border-mint/40 bg-mint/10 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-mint" />
              <h2 className="text-sm font-bold text-ink">Pague-se primeiro</h2>
            </div>
            <button
              type="button"
              onClick={() => dismiss('payself', monthKey)}
              className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink"
              aria-label="Dispensar sugestão deste mês"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            O salário caiu. Separe para a reserva antes de gastar
            {goalsMonthly > 0 ? ` (e guarde ${formatBRL(goalsMonthly, hideValues)} nos cofrinhos abaixo)` : ''}.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex h-11 flex-1 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3">
              <span className="text-xs text-ink-muted">R$</span>
              <input
                inputMode="numeric"
                aria-label="Valor para guardar na reserva"
                value={paySelfStr || String(suggestedPaySelf)}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '');
                  setPaySelfStr(v);
                  writeLS('sobra-payself-amount', v);
                }}
                className="font-mono-num w-full bg-transparent text-sm text-ink focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void save(paySelfAmount, () => dismiss('payself', monthKey))}
              className="h-11 shrink-0 rounded-full bg-mint px-4 text-xs font-bold text-obsidian disabled:opacity-60"
            >
              Guardar agora
            </button>
          </div>
        </section>
      )}

      {/* DINHEIRO EXTRA */}
      {extraTx && extraSplit && (
        <section className="rounded-2xl border border-hairline bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-mint" />
              <h2 className="text-sm font-bold text-ink">
                Entrou {formatBRL(extraTx.amount, hideValues)} extra
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dismiss('extra', extraTx.id)}
              className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink"
              aria-label="Dispensar sugestão"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-xs text-ink-secondary">“{extraTx.title}” — sugestão de divisão:</p>
          <ul className="mt-2 space-y-1 text-xs text-ink">
            <li className="flex justify-between">
              <span>Reserva e metas</span>
              <span className="font-mono-num">{formatBRL(extraSplit.reserve, hideValues)}</span>
            </li>
            {extraSplit.debt > 0 && (
              <li className="flex justify-between">
                <span>Adiantar dívidas/parcelas</span>
                <span className="font-mono-num">{formatBRL(extraSplit.debt, hideValues)}</span>
              </li>
            )}
            <li className="flex justify-between">
              <span>Livre para aproveitar</span>
              <span className="font-mono-num">{formatBRL(extraSplit.free, hideValues)}</span>
            </li>
          </ul>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(extraSplit.reserve, () => dismiss('extra', extraTx.id))}
            className="mt-3 h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
          >
            Guardar {formatBRL(extraSplit.reserve, hideValues)} na reserva
          </button>
        </section>
      )}

      {/* FECHAMENTO DO MÊS */}
      {showClosing && (
        <section className="rounded-2xl border border-hairline bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="h-4 w-4 text-mint" />
              <h2 className="text-sm font-bold text-ink">Fechamento de {formatMonthLabel(prevMonth)}</h2>
            </div>
            <button
              type="button"
              onClick={() => dismiss('closing', prevMonth)}
              className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:text-ink"
              aria-label="Fechar resumo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-ink-secondary">Entrou</p>
              <p className="font-mono-num text-sm font-bold text-mint">{formatBRL(closing.income, hideValues)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-ink-secondary">Gastou</p>
              <p className="font-mono-num text-sm font-bold text-ink">{formatBRL(closing.spent, hideValues)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-ink-secondary">Guardou</p>
              <p className="font-mono-num text-sm font-bold text-mint">{formatBRL(closing.saved, hideValues)}</p>
            </div>
          </div>
          {closing.topCategory && (
            <p className="mt-2 text-xs text-ink-secondary">
              Maior gasto: {CATEGORY_META[closing.topCategory.category as keyof typeof CATEGORY_META]?.label ?? closing.topCategory.category}{' '}
              ({formatBRL(closing.topCategory.amount, hideValues)}).
            </p>
          )}
          <a
            href={`/relatorio?mes=${prevMonth}`}
            className="mt-2.5 flex h-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink"
          >
            Ver relatório completo
          </a>
        </section>
      )}

      {/* SAÚDE FINANCEIRA + FATIAS DA RENDA */}
      {health && health.income > 0 && (
        <section className="rounded-2xl border border-hairline bg-surface p-4">
          <button
            type="button"
            onClick={() => setShowHealth((v) => !v)}
            aria-expanded={showHealth}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2">
              <HeartPulse className={`h-4 w-4 ${scoreColor}`} />
              <div>
                <h2 className="text-sm font-bold text-ink">Saúde financeira</h2>
                <p className="text-xs text-ink-secondary">{health.label}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className={`font-mono-num text-2xl font-bold ${scoreColor}`}>{health.score}</span>
              <span className="text-xs text-ink-muted">/100</span>
              <ChevronDown
                className={`ml-1 h-4 w-4 text-ink-muted transition ${showHealth ? 'rotate-180' : ''}`}
              />
            </div>
          </button>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${health.score}%` }} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink">
            <strong>Próximo passo:</strong> {health.weakest.tip}
          </p>

          {showHealth && (
            <div className="mt-3 space-y-3 border-t border-hairline pt-3">
              <ul className="space-y-2">
                {health.factors.map((f) => (
                  <li key={f.key}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">{f.label}</span>
                      <span className="font-mono-num text-ink-secondary">
                        {f.points}/{f.max}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary">{f.detail}</p>
                  </li>
                ))}
              </ul>

              {/* Fatias da renda */}
              <div>
                <p className="text-xs font-semibold text-ink">
                  Para onde vai a renda ({formatBRL(health.income, hideValues)}/mês)
                </p>
                <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className="h-full bg-amber-bill"
                    style={{ width: `${Math.min(100, health.commitmentPct)}%` }}
                  />
                  <div
                    className="h-full bg-ink-muted"
                    style={{ width: `${Math.min(variablePct, Math.max(0, 100 - health.commitmentPct))}%` }}
                  />
                  <div className="h-full bg-mint" style={{ width: `${leftPct}%` }}
                  />
                </div>
                <ul className="mt-1.5 space-y-0.5 text-[11px] text-ink-secondary">
                  {(
                    [
                      ['bg-amber-bill', 'Fixas', health.commitmentPct, health.mandatory],
                      ['bg-ink-muted', 'Dia a dia (média)', variablePct, health.variable],
                      ['bg-mint', 'Sobra', leftPct, Math.max(0, health.surplus)],
                    ] as const
                  ).map(([color, label, pct, value]) => (
                    <li key={label} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
                        {label} {pct}%
                      </span>
                      <span className="font-mono-num whitespace-nowrap">
                        {formatBRL(value, hideValues)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Referência saudável: até 50% em fixas e pelo menos 20% guardado. Gastos do dia a dia
                  neste mês: {formatBRL(summary.variablePaid, hideValues)}.
                </p>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
