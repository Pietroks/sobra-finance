'use client';

import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { InvestmentItem } from '../types/finance';
import { formatBRL, LIQUIDITY_LABELS } from '../lib/format';

import { AnnualBoxes } from './AnnualBoxes';
import { buildPersonalizedPlan, estimatePortfolioYield, RESEARCHED_INVESTMENTS } from '../lib/investmentResearch';

interface InvestmentPlanTabProps {
  plan: ReturnType<typeof buildPersonalizedPlan>;
  investments: InvestmentItem[];
  yieldMap: Map<string, ReturnType<typeof estimatePortfolioYield>>;
  hideValues: boolean;
  onAddInvestment: (item: InvestmentItem) => Promise<boolean>;
}

/** Aba "Plano": passos para uma vida financeira estável, com o progresso real. */
export function InvestmentPlanTab({ plan, investments, yieldMap, hideValues, onAddInvestment }: InvestmentPlanTabProps) {
  return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-hairline bg-surface p-4">
            <h2 className="text-sm font-bold text-ink">Plano sem prender seu dinheiro</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Meta de reserva líquida (6× obrigatórias):{' '}
              <strong className="font-mono-num text-ink">
                {formatBRL(plan.emergencyTarget, hideValues)}
              </strong>
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Base: média das obrigatórias dos próximos 6 meses (
              {formatBRL(plan.baseMonthlyMandatory, hideValues)}/mês).
              {plan.excludedNames.length > 0 &&
                ` Não conta como reserva: ${plan.excludedNames.join(', ')} (garante o limite do cartão).`}
            </p>

            <div className="mt-4 divide-y divide-hairline">
              {plan.recommendations.map((rec) => {
                // Porcentagem real (pode passar de 100%); só a barra para no 100%
                const pct =
                  rec.targetAmount > 0
                    ? Math.round((rec.currentProgress / rec.targetAmount) * 100)
                    : 0;
                const barPct = Math.min(100, Math.max(0, pct));
                return (
                  <div key={rec.step} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                          Passo {rec.step}
                        </span>
                        <h3 className="text-sm font-bold text-ink">{rec.title}</h3>
                        <p className="text-xs font-semibold text-mint">{rec.subtitle}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          rec.status === 'concluido'
                            ? 'bg-mint/15 text-mint'
                            : rec.status === 'prioridade'
                              ? 'bg-amber-bill/15 text-amber-bill'
                              : 'bg-surface-elevated text-ink-secondary'
                        }`}
                      >
                        {rec.status === 'concluido'
                          ? 'Concluído'
                          : rec.status === 'prioridade'
                            ? 'Prioridade'
                            : 'Depois'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                      {rec.rationale}
                    </p>
                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="font-mono-num text-ink-secondary">
                          {formatBRL(rec.currentProgress, hideValues)} /{' '}
                          {formatBRL(rec.targetAmount, hideValues)}
                        </span>
                        <span className="font-mono-num font-bold text-ink">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div className="h-full rounded-full bg-mint" style={{ width: `${barPct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <AnnualBoxes
            investments={investments}
            hideValues={hideValues}
            estimatedValue={(inv) => yieldMap.get(inv.id)?.estimatedCurrentValue ?? inv.currentValue}
            onAddInvestment={onAddInvestment}
          />

          <div className="space-y-2.5">
            <h3 className="px-0.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
              Opções líquidas pesquisadas
            </h3>
            <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
              {RESEARCHED_INVESTMENTS.filter((o) => o.category !== 'referencia').map((opt) => {
                const liq = LIQUIDITY_LABELS[opt.liquidity];
                return (
                  <div key={opt.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{opt.name}</p>
                        <p className="text-xs text-ink-secondary">{opt.institution}</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-hairline bg-surface-elevated px-2.5 py-0.5 text-[10px] font-bold text-ink">
                        {liq.short}
                      </span>
                    </div>

                    <p className="mt-2 text-xs font-semibold text-mint">{opt.highlight}</p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {opt.fgcCovered && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                          <ShieldCheck className="h-3 w-3 text-mint" />
                          FGC até R$ 250k
                        </span>
                      )}
                      {opt.isTaxFree && (
                        <span className="rounded-md bg-mint/15 px-2 py-0.5 text-[10px] font-bold text-mint">
                          0% IR
                        </span>
                      )}
                      {opt.lockupDays > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-bill/15 px-2 py-0.5 text-[10px] font-bold text-amber-bill">
                          <Lock className="h-3 w-3" />
                          Carência {opt.lockupDays}d
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-mint/10 px-2 py-0.5 text-[10px] font-bold text-mint">
                          <CheckCircle2 className="h-3 w-3" />
                          Sem carência
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="px-2 text-center text-[11px] text-ink-muted">
            Conteúdo educacional para apoio à decisão. Confirme as taxas vigentes no app do banco
            antes de aplicar.
          </p>
        </div>
  );
}
