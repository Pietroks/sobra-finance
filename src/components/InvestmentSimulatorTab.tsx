'use client';

import {
  formatBRL,
  formatCurrencyMask,
  formatPercent,
  numberToCurrencyMask,
} from '../lib/format';

import { RESEARCHED_INVESTMENTS, simulateInvestment } from '../lib/investmentResearch';

const HORIZON_OPTIONS = [
  { days: 30, label: '30 dias' },
  { days: 90, label: '3 meses' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '1 ano' },
];

interface InvestmentSimulatorTabProps {
  hideValues: boolean;
  freeSurplusThisMonth: number;
  simAmountStr: string;
  setSimAmountStr: (value: string) => void;
  simDays: number;
  setSimDays: (days: number) => void;
  simulationRows: ReturnType<typeof simulateInvestment>[];
  handlePrefillFromSimulator: (opt: (typeof RESEARCHED_INVESTMENTS)[number]) => void;
}

/** Aba "Simulador": quanto cada opção pesquisada renderia, já sem IR. */
export function InvestmentSimulatorTab({
  hideValues,
  freeSurplusThisMonth,
  simAmountStr,
  setSimAmountStr,
  simDays,
  setSimDays,
  simulationRows,
  handlePrefillFromSimulator,
}: InvestmentSimulatorTabProps) {
  return (
        <div className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-hairline bg-surface p-4">
            <div>
              <label
                htmlFor="sim-amount"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary"
              >
                Valor para simular (R$)
              </label>
              <div className="flex h-12 items-center gap-2 rounded-xl border border-hairline bg-obsidian px-4 focus-within:border-mint">
                <span className="font-mono-num text-sm font-bold text-ink-muted">R$</span>
                <input
                  id="sim-amount"
                  type="text"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={simAmountStr}
                  onChange={(e) => setSimAmountStr(formatCurrencyMask(e.target.value))}
                  className="font-mono-num w-full bg-transparent text-xl font-bold text-ink focus:outline-none"
                />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {!hideValues && freeSurplusThisMonth > 100 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSimAmountStr(numberToCurrencyMask(Math.round(freeSurplusThisMonth)))
                    }
                    className="h-11 rounded-full bg-mint/15 px-3.5 text-xs font-bold text-mint"
                  >
                    Sobra ({formatBRL(Math.round(freeSurplusThisMonth))})
                  </button>
                )}
                {[500, 1000, 5000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSimAmountStr(numberToCurrencyMask(v))}
                    className="h-11 rounded-full border border-hairline bg-surface-elevated px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink"
                  >
                    {formatBRL(v)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-ink-secondary">
                Prazo pretendido
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {HORIZON_OPTIONS.map((h) => (
                  <button
                    key={h.days}
                    type="button"
                    aria-pressed={simDays === h.days}
                    onClick={() => setSimDays(h.days)}
                    className={`h-11 whitespace-nowrap rounded-full px-1 text-[11px] font-bold transition sm:text-xs ${
                      simDays === h.days
                        ? 'bg-mint text-obsidian'
                        : 'border border-hairline bg-obsidian text-ink-secondary'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
            {simulationRows.map((row, idx) => (
              <div
                key={row.option.id}
                className={`p-4 ${row.isLockedForHorizon ? 'opacity-45' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {idx === 0 && !row.isLockedForHorizon && (
                        <span className="rounded-full bg-mint px-2 py-0.5 text-[10px] font-extrabold text-obsidian">
                          MELHOR LÍQUIDO
                        </span>
                      )}
                      {row.isLockedForHorizon && (
                        <span className="rounded-full bg-amber-bill/15 px-2 py-0.5 text-[10px] font-bold text-amber-bill">
                          CARÊNCIA {row.option.lockupDays}d
                        </span>
                      )}
                      <p className="text-sm font-bold text-ink">{row.option.name}</p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-secondary">
                      {row.option.institution}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono-num whitespace-nowrap text-sm font-bold text-mint">
                      +{formatBRL(row.netProfit, hideValues)}
                    </p>
                    <p className="font-mono-num whitespace-nowrap text-[11px] text-ink-secondary">
                      {formatBRL(row.netAmount, hideValues)}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      Líquido a.a.:{' '}
                      <strong className="font-mono-num text-ink">
                        {formatPercent(row.effectiveAnnualNetRate)}
                      </strong>
                    </span>
                    {row.irPaid > 0 && <span>IR: −{formatBRL(row.irPaid, hideValues)}</span>}
                    {row.iofPaid > 0 && (
                      <span className="text-amber-bill">
                        IOF: −{formatBRL(row.iofPaid, hideValues)}
                      </span>
                    )}
                    {row.option.isTaxFree && <span className="text-mint">Isento IR/IOF</span>}
                  </div>
                  {!row.isLockedForHorizon && row.option.category !== 'referencia' && (
                    <button
                      type="button"
                      onClick={() => handlePrefillFromSimulator(row.option)}
                      className="h-11 shrink-0 rounded-full border border-mint/35 bg-mint/10 px-3.5 text-xs font-bold text-mint hover:bg-mint/20"
                    >
                      + Carteira
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
  );
}
