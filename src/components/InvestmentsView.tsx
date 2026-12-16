'use client';

import { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Landmark,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { InvestmentItem, InvestmentType, LiquidityTier, MarketRates } from '../types/finance';
import { createId, formatBRL, formatPercent, getTodayISO, LIQUIDITY_LABELS } from '../lib/format';
import {
  buildPersonalizedPlan,
  RESEARCHED_INVESTMENTS,
  simulateInvestment,
} from '../lib/investmentResearch';

interface InvestmentsViewProps {
  investments: InvestmentItem[];
  rates: MarketRates;
  monthlyMandatoryExpenses: number;
  freeSurplusThisMonth: number;
  onAddInvestment: (item: InvestmentItem) => void;
  onDeleteInvestment: (id: string) => void;
  onRefreshRates: () => void;
}

type SubTab = 'suggestions' | 'simulator' | 'portfolio';

const HORIZON_OPTIONS = [
  { days: 15, label: '15 dias' },
  { days: 30, label: '30 dias' },
  { days: 90, label: '3 meses' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '1 ano' },
  { days: 730, label: '2 anos' },
];

export function InvestmentsView({
  investments,
  rates,
  monthlyMandatoryExpenses,
  freeSurplusThisMonth,
  onAddInvestment,
  onDeleteInvestment,
  onRefreshRates,
}: InvestmentsViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('suggestions');
  const [simAmountStr, setSimAmountStr] = useState(() =>
    String(freeSurplusThisMonth > 200 ? Math.round(freeSurplusThisMonth) : 1000)
  );
  const [simDays, setSimDays] = useState(180);

  // Form nova aplicação na carteira
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('C6 Bank');
  const [type, setType] = useState<InvestmentType>('cdb_liquidez');
  const [amountStr, setAmountStr] = useState('');
  const [rateLabel, setRateLabel] = useState('101,5% CDI');
  const [liquidity, setLiquidity] = useState<LiquidityTier>('imediata_d0');
  const [isTaxFree, setIsTaxFree] = useState(false);

  const totalCurrent = investments.reduce((s, i) => s + i.currentValue, 0);
  const totalInvested = investments.reduce((s, i) => s + i.amountInvested, 0);
  const totalGain = totalCurrent - totalInvested;

  const plan = useMemo(
    () => buildPersonalizedPlan(monthlyMandatoryExpenses, investments, freeSurplusThisMonth),
    [monthlyMandatoryExpenses, investments, freeSurplusThisMonth]
  );

  const simAmount = Math.max(0, Number(simAmountStr.replace(',', '.')) || 0);

  const simulationRows = useMemo(() => {
    return RESEARCHED_INVESTMENTS.map((opt) => simulateInvestment(opt, simAmount, simDays, rates))
      .sort((a, b) => {
        if (a.isLockedForHorizon !== b.isLockedForHorizon) {
          return a.isLockedForHorizon ? 1 : -1;
        }
        return b.netProfit - a.netProfit;
      });
  }, [simAmount, simDays, rates]);

  function handleSaveInvestment(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(amountStr.replace(',', '.'));
    if (!name.trim() || !Number.isFinite(val) || val <= 0) return;

    onAddInvestment({
      id: createId('inv'),
      name: name.trim(),
      institution: institution.trim() || 'Banco',
      type,
      amountInvested: val,
      currentValue: val,
      rateLabel: rateLabel.trim() || '100% CDI',
      isTaxFree,
      liquidity,
      startDate: getTodayISO(),
    });

    setName('');
    setAmountStr('');
    setShowAddForm(false);
    setSubTab('portfolio');
  }

  return (
    <div className="space-y-4 pb-28">
      {/* Header com taxas do Banco Central */}
      <section className="rounded-3xl border border-sky-500/25 bg-gradient-to-br from-[#0e1c30] via-[#0f172a] to-[#0c1220] p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Patrimônio Investido</p>
            <p className="font-mono-num mt-0.5 text-3xl font-extrabold text-white">
              {formatBRL(totalCurrent)}
            </p>
            {totalGain !== 0 && (
              <p className="font-mono-num mt-0.5 text-xs font-semibold text-emerald-400">
                {totalGain >= 0 ? '+' : ''}
                {formatBRL(totalGain)} de rendimento acumulado
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onRefreshRates}
            className="flex items-center gap-1 rounded-xl bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 ring-1 ring-slate-700 hover:bg-slate-800"
            title="Atualizar taxas do Banco Central"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            BCB {rates.source === 'bcb_live' ? 'Ao vivo' : 'Ref.'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-center">
          <div className="rounded-xl bg-slate-900/70 py-2">
            <p className="text-[10px] text-slate-400">Selic</p>
            <p className="font-mono-num text-xs font-bold text-sky-300">
              {formatPercent(rates.selic)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/70 py-2">
            <p className="text-[10px] text-slate-400">CDI</p>
            <p className="font-mono-num text-xs font-bold text-emerald-300">
              {formatPercent(rates.cdi)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/70 py-2">
            <p className="text-[10px] text-slate-400">IPCA 12m</p>
            <p className="font-mono-num text-xs font-bold text-amber-300">
              {formatPercent(rates.ipca12m)}
            </p>
          </div>
        </div>
      </section>

      {/* Sub-abas */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900 p-1 ring-1 ring-slate-800">
        {(
          [
            ['suggestions', 'Sugestões', Sparkles],
            ['simulator', 'Simulador', Calculator],
            ['portfolio', 'Carteira', Landmark],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
              subTab === key
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* ABA 1: SUGESTÕES PERSONALIZADAS + PESQUISA */}
      {subTab === 'suggestions' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-emerald-500/20 bg-[#101726] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Plano sob medida (Sem prender por anos)</h3>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                Foco em liquidez
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Baseado nas suas contas obrigatórias ({formatBRL(monthlyMandatoryExpenses || 2000)}/mês).
              Meta de reserva líquida: <strong className="text-white">{formatBRL(plan.emergencyTarget)}</strong>.
            </p>

            <div className="mt-3 space-y-2.5">
              {plan.recommendations.map((rec) => {
                const pct =
                  rec.targetAmount > 0
                    ? Math.min(100, Math.round((rec.currentProgress / rec.targetAmount) * 100))
                    : 0;
                return (
                  <div
                    key={rec.step}
                    className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                          Passo {rec.step}
                        </span>
                        <h4 className="text-sm font-bold text-white">{rec.title}</h4>
                        <p className="text-xs font-medium text-emerald-300">{rec.subtitle}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          rec.status === 'concluido'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : rec.status === 'prioridade'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {rec.status === 'concluido'
                          ? 'Concluído'
                          : rec.status === 'prioridade'
                            ? 'Prioridade agora'
                            : 'Próximo passo'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{rec.rationale}</p>
                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-slate-400">
                          {formatBRL(rec.currentProgress)} de {formatBRL(rec.targetAmount)}
                        </span>
                        <span className="font-mono-num font-bold text-slate-200">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Catálogo pesquisado */}
          <div className="space-y-2.5">
            <h3 className="px-1 text-sm font-bold text-white">
              Opções pesquisadas com alta liquidez
            </h3>
            {RESEARCHED_INVESTMENTS.filter((o) => o.category !== 'referencia').map((opt) => {
              const liq = LIQUIDITY_LABELS[opt.liquidity];
              return (
                <div
                  key={opt.id}
                  className="rounded-2xl border border-slate-800 bg-[#101726] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">{opt.name}</p>
                      <p className="text-xs text-slate-400">{opt.institution}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${liq.tone}`}>
                      {liq.short}
                    </span>
                  </div>

                  <p className="mt-2 text-xs font-semibold text-emerald-300">{opt.highlight}</p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {opt.fgcCovered && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        <ShieldCheck className="h-3 w-3 text-emerald-400" />
                        FGC até R$ 250k
                      </span>
                    )}
                    {opt.riskLevel === 'soberano' && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                        <ShieldCheck className="h-3 w-3 text-sky-400" />
                        Garantia Tesouro Nacional
                      </span>
                    )}
                    {opt.isTaxFree && (
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        0% IR
                      </span>
                    )}
                    {opt.lockupDays > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        <Lock className="h-3 w-3" />
                        Carência {opt.lockupDays}d
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Sem carência
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
                    <strong className="text-slate-200">Ideal para:</strong> {opt.bestFor}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="px-2 text-center text-[11px] text-slate-500">
            Conteúdo educacional para apoio à decisão. Confirme as taxas vigentes no app do banco/corretora antes de aplicar.
          </p>
        </div>
      )}

      {/* ABA 2: SIMULADOR LÍQUIDO (IR + IOF + B3) */}
      {subTab === 'simulator' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-800 bg-[#101726] p-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Quanto você quer simular? (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={simAmountStr}
                onChange={(e) => setSimAmountStr(e.target.value)}
                className="font-mono-num w-full rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xl font-bold text-white focus:border-sky-400 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[500, 1000, 3000, 5000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSimAmountStr(String(v))}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    {formatBRL(v)}
                  </button>
                ))}
                {freeSurplusThisMonth > 100 && (
                  <button
                    type="button"
                    onClick={() => setSimAmountStr(String(Math.round(freeSurplusThisMonth)))}
                    className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
                  >
                    Sobra do mês ({formatBRL(Math.round(freeSurplusThisMonth))})
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">
                Por quanto tempo pretende deixar aplicado?
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {HORIZON_OPTIONS.map((h) => (
                  <button
                    key={h.days}
                    type="button"
                    onClick={() => setSimDays(h.days)}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      simDays === h.days
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 ring-1 ring-slate-800'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {simulationRows.map((row, idx) => (
              <div
                key={row.option.id}
                className={`rounded-2xl border p-4 ${
                  row.isLockedForHorizon
                    ? 'border-slate-800/60 bg-slate-950/60 opacity-60'
                    : idx === 0
                      ? 'border-emerald-500/40 bg-emerald-950/20'
                      : 'border-slate-800 bg-[#101726]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      {idx === 0 && !row.isLockedForHorizon && (
                        <span className="rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                          MELHOR LÍQUIDO
                        </span>
                      )}
                      {row.isLockedForHorizon && (
                        <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          TRAVADO ({row.option.lockupDays}d)
                        </span>
                      )}
                      <p className="text-sm font-bold text-white">{row.option.name}</p>
                    </div>
                    <p className="text-[11px] text-slate-400">{row.option.institution}</p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono-num text-sm font-extrabold text-emerald-400">
                      +{formatBRL(row.netProfit)}
                    </p>
                    <p className="font-mono-num text-[11px] text-slate-400">
                      Total: {formatBRL(row.netAmount)}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                  <span>
                    Líquido a.a.:{' '}
                    <strong className="font-mono-num text-slate-200">
                      {formatPercent(row.effectiveAnnualNetRate)}
                    </strong>
                  </span>
                  {row.irPaid > 0 && (
                    <span>IR: −{formatBRL(row.irPaid)}</span>
                  )}
                  {row.iofPaid > 0 && (
                    <span className="text-amber-300">IOF: −{formatBRL(row.iofPaid)}</span>
                  )}
                  {row.option.isTaxFree && (
                    <span className="text-emerald-300">Isento de IR/IOF</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA 3: MINHA CARTEIRA */}
      {subTab === 'portfolio' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Meus Investimentos</h3>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSaveInvestment}
              className="space-y-3 rounded-3xl border border-slate-800 bg-[#101726] p-4"
            >
              <input
                type="text"
                placeholder="Nome (Ex: CDB Liquidez Diária C6)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Banco / Corretora"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Valor atual (R$)"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  required
                  className="font-mono-num rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Taxa (Ex: 102% CDI)"
                  value={rateLabel}
                  onChange={(e) => setRateLabel(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
                <select
                  value={liquidity}
                  onChange={(e) => setLiquidity(e.target.value as LiquidityTier)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="imediata_d0">Liquidez Imediata (D+0)</option>
                  <option value="d1">Resgate D+1</option>
                  <option value="curto_6m">Curto Prazo (6m)</option>
                  <option value="medio_12m">Médio Prazo (12m)</option>
                  <option value="longo">Longo Prazo (+2a)</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <select
                  value={type}
                  onChange={(e) => {
                    const next = e.target.value as InvestmentType;
                    setType(next);
                    setIsTaxFree(next === 'lci_lca' || next === 'poupanca');
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                >
                  <option value="cdb_liquidez">CDB Liquidez Diária</option>
                  <option value="tesouro_selic">Tesouro Selic</option>
                  <option value="lci_lca">LCI / LCA</option>
                  <option value="conta_remunerada">Conta Remunerada</option>
                  <option value="etf_rf">ETF Renda Fixa</option>
                  <option value="poupanca">Poupança</option>
                  <option value="outro">Outro</option>
                </select>

                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={isTaxFree}
                    onChange={(e) => setIsTaxFree(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Isento de IR
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-slate-950"
              >
                Adicionar à Carteira
              </button>
            </form>
          )}

          {investments.length === 0 ? (
            <div className="rounded-3xl border border-slate-800 bg-[#101726] p-8 text-center">
              <TrendingUp className="mx-auto h-8 w-8 text-slate-600" />
              <p className="mt-2 text-sm font-semibold text-slate-300">
                Nenhum investimento cadastrado ainda
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Cadastre seu CDB do C6, Tesouro Selic ou caixinhas para acompanhar tudo aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {investments.map((inv) => {
                const liq = LIQUIDITY_LABELS[inv.liquidity];
                return (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#101726] p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-white">{inv.name}</p>
                        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${liq.tone}`}>
                          {liq.short}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {inv.institution} • {inv.rateLabel} {inv.isTaxFree ? '• Isento IR' : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-num text-sm font-extrabold text-sky-300">
                        {formatBRL(inv.currentValue)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteInvestment(inv.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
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
      )}
    </div>
  );
}
