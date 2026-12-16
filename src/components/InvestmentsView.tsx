'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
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
    <div className="space-y-5 pb-28">
      {/* Header Obsidiana */}
      <section className="pt-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A94A6]">
              Patrimônio investido
            </span>
            <p className="font-mono-num mt-1.5 text-3xl font-bold text-[#F8FAFC]">
              {formatBRL(totalCurrent)}
            </p>
            {totalGain !== 0 && (
              <p className="font-mono-num mt-1 text-xs font-semibold text-[#2CE5A7]">
                {totalGain >= 0 ? '+' : ''}
                {formatBRL(totalGain)} acumulado
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onRefreshRates}
            className="flex h-9 items-center gap-1.5 rounded-full border border-[#1F2430] bg-[#0D0F14] px-3 text-[11px] font-semibold text-[#8A94A6] hover:text-[#F8FAFC]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#2CE5A7]" />
            BCB {rates.source === 'bcb_live' ? 'Ao vivo' : 'Ref.'}
          </button>
        </div>

        {/* Faixa de indicadores BCB */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-[#1F2430] rounded-2xl border border-[#1F2430] bg-[#0D0F14] py-2.5 text-center">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#8A94A6]">Selic</p>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-[#F8FAFC]">
              {formatPercent(rates.selic)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#8A94A6]">CDI</p>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-[#2CE5A7]">
              {formatPercent(rates.cdi)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#8A94A6]">IPCA 12m</p>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-[#F5B942]">
              {formatPercent(rates.ipca12m)}
            </p>
          </div>
        </div>
      </section>

      {/* Sub-abas limpas */}
      <div className="grid grid-cols-3 gap-1 rounded-full border border-[#1F2430] bg-[#0D0F14] p-1">
        {(
          [
            ['suggestions', 'Plano'],
            ['simulator', 'Simulador'],
            ['portfolio', 'Carteira'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`h-9 rounded-full text-xs font-bold transition ${
              subTab === key
                ? 'bg-[#F8FAFC] text-[#060709]'
                : 'text-[#8A94A6] hover:text-[#F8FAFC]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ABA 1: PLANO + PESQUISA */}
      {subTab === 'suggestions' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-4">
            <h2 className="text-sm font-bold text-[#F8FAFC]">Plano sem prender seu dinheiro</h2>
            <p className="mt-1 text-xs text-[#8A94A6]">
              Meta de reserva líquida (6× obrigatórias):{' '}
              <strong className="font-mono-num text-[#F8FAFC]">
                {formatBRL(plan.emergencyTarget)}
              </strong>
            </p>

            <div className="mt-4 divide-y divide-[#1F2430]">
              {plan.recommendations.map((rec) => {
                const pct =
                  rec.targetAmount > 0
                    ? Math.min(100, Math.round((rec.currentProgress / rec.targetAmount) * 100))
                    : 0;
                return (
                  <div key={rec.step} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8A94A6]">
                          Passo {rec.step}
                        </span>
                        <h3 className="text-sm font-bold text-[#F8FAFC]">{rec.title}</h3>
                        <p className="text-xs font-semibold text-[#2CE5A7]">{rec.subtitle}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          rec.status === 'concluido'
                            ? 'bg-[#2CE5A7]/15 text-[#2CE5A7]'
                            : rec.status === 'prioridade'
                              ? 'bg-[#F5B942]/15 text-[#F5B942]'
                              : 'bg-[#14171F] text-[#8A94A6]'
                        }`}
                      >
                        {rec.status === 'concluido'
                          ? 'Concluído'
                          : rec.status === 'prioridade'
                            ? 'Prioridade'
                            : 'Depois'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8A94A6]">{rec.rationale}</p>
                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="font-mono-num text-[#8A94A6]">
                          {formatBRL(rec.currentProgress)} / {formatBRL(rec.targetAmount)}
                        </span>
                        <span className="font-mono-num font-bold text-[#F8FAFC]">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#14171F]">
                        <div
                          className="h-full rounded-full bg-[#2CE5A7]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="px-0.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A94A6]">
              Opções líquidas pesquisadas
            </h3>
            <div className="divide-y divide-[#1F2430] overflow-hidden rounded-2xl border border-[#1F2430] bg-[#0D0F14]">
              {RESEARCHED_INVESTMENTS.filter((o) => o.category !== 'referencia').map((opt) => {
                const liq = LIQUIDITY_LABELS[opt.liquidity];
                return (
                  <div key={opt.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#F8FAFC]">{opt.name}</p>
                        <p className="text-xs text-[#8A94A6]">{opt.institution}</p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#1F2430] bg-[#14171F] px-2.5 py-0.5 text-[10px] font-bold text-[#F8FAFC]">
                        {liq.short}
                      </span>
                    </div>

                    <p className="mt-2 text-xs font-semibold text-[#2CE5A7]">{opt.highlight}</p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {opt.fgcCovered && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#1F2430] bg-[#14171F] px-2 py-0.5 text-[10px] font-semibold text-[#8A94A6]">
                          <ShieldCheck className="h-3 w-3 text-[#2CE5A7]" />
                          FGC até R$ 250k
                        </span>
                      )}
                      {opt.isTaxFree && (
                        <span className="rounded-md bg-[#2CE5A7]/15 px-2 py-0.5 text-[10px] font-bold text-[#2CE5A7]">
                          0% IR
                        </span>
                      )}
                      {opt.lockupDays > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#F5B942]/15 px-2 py-0.5 text-[10px] font-bold text-[#F5B942]">
                          <Lock className="h-3 w-3" />
                          Carência {opt.lockupDays}d
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#2CE5A7]/10 px-2 py-0.5 text-[10px] font-bold text-[#2CE5A7]">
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

          <p className="px-2 text-center text-[11px] text-[#5B6475]">
            Conteúdo educacional para apoio à decisão. Confirme as taxas vigentes no app do banco antes de aplicar.
          </p>
        </div>
      )}

      {/* ABA 2: SIMULADOR LÍQUIDO */}
      {subTab === 'simulator' && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8A94A6]">
                Valor para simular (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={simAmountStr}
                onChange={(e) => setSimAmountStr(e.target.value)}
                className="font-mono-num h-12 w-full rounded-xl border border-[#1F2430] bg-[#060709] px-4 text-xl font-bold text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[500, 1000, 3000, 5000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSimAmountStr(String(v))}
                    className="h-8 rounded-full border border-[#1F2430] bg-[#14171F] px-3 text-[11px] font-semibold text-[#8A94A6] hover:text-[#F8FAFC]"
                  >
                    {formatBRL(v)}
                  </button>
                ))}
                {freeSurplusThisMonth > 100 && (
                  <button
                    type="button"
                    onClick={() => setSimAmountStr(String(Math.round(freeSurplusThisMonth)))}
                    className="h-8 rounded-full bg-[#2CE5A7]/15 px-3 text-[11px] font-bold text-[#2CE5A7]"
                  >
                    Sobra ({formatBRL(Math.round(freeSurplusThisMonth))})
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[#8A94A6]">
                Prazo pretendido
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {HORIZON_OPTIONS.map((h) => (
                  <button
                    key={h.days}
                    type="button"
                    onClick={() => setSimDays(h.days)}
                    className={`h-9 rounded-full text-xs font-bold transition ${
                      simDays === h.days
                        ? 'bg-[#2CE5A7] text-[#060709]'
                        : 'border border-[#1F2430] bg-[#060709] text-[#8A94A6]'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#1F2430] overflow-hidden rounded-2xl border border-[#1F2430] bg-[#0D0F14]">
            {simulationRows.map((row, idx) => (
              <div
                key={row.option.id}
                className={`p-4 ${row.isLockedForHorizon ? 'opacity-45' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {idx === 0 && !row.isLockedForHorizon && (
                        <span className="rounded-full bg-[#2CE5A7] px-2 py-0.5 text-[10px] font-extrabold text-[#060709]">
                          MELHOR LÍQUIDO
                        </span>
                      )}
                      {row.isLockedForHorizon && (
                        <span className="rounded-full bg-[#F5B942]/15 px-2 py-0.5 text-[10px] font-bold text-[#F5B942]">
                          CARÊNCIA {row.option.lockupDays}d
                        </span>
                      )}
                      <p className="text-sm font-bold text-[#F8FAFC]">{row.option.name}</p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#8A94A6]">{row.option.institution}</p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono-num text-sm font-bold text-[#2CE5A7]">
                      +{formatBRL(row.netProfit)}
                    </p>
                    <p className="font-mono-num text-[11px] text-[#8A94A6]">
                      {formatBRL(row.netAmount)}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#8A94A6]">
                  <span>
                    Líquido a.a.:{' '}
                    <strong className="font-mono-num text-[#F8FAFC]">
                      {formatPercent(row.effectiveAnnualNetRate)}
                    </strong>
                  </span>
                  {row.irPaid > 0 && <span>IR: −{formatBRL(row.irPaid)}</span>}
                  {row.iofPaid > 0 && (
                    <span className="text-[#F5B942]">IOF: −{formatBRL(row.iofPaid)}</span>
                  )}
                  {row.option.isTaxFree && <span className="text-[#2CE5A7]">Isento IR/IOF</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA 3: CARTEIRA */}
      {subTab === 'portfolio' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A94A6]">
              Meus investimentos
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="flex h-9 items-center gap-1 rounded-full bg-[#2CE5A7] px-3.5 text-xs font-bold text-[#060709]"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              Registrar
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSaveInvestment}
              className="space-y-3 rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-4"
            >
              <input
                type="text"
                placeholder="Nome (Ex: CDB Liquidez Diária C6)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Banco / Corretora"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="h-11 rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Valor atual (R$)"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  required
                  className="font-mono-num h-11 rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Taxa (Ex: 102% CDI)"
                  value={rateLabel}
                  onChange={(e) => setRateLabel(e.target.value)}
                  className="h-11 rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
                />
                <select
                  value={liquidity}
                  onChange={(e) => setLiquidity(e.target.value as LiquidityTier)}
                  className="h-11 rounded-xl border border-[#1F2430] bg-[#060709] px-3 text-xs text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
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
                  className="h-10 rounded-xl border border-[#1F2430] bg-[#060709] px-3 text-xs text-[#F8FAFC]"
                >
                  <option value="cdb_liquidez">CDB Liquidez Diária</option>
                  <option value="tesouro_selic">Tesouro Selic</option>
                  <option value="lci_lca">LCI / LCA</option>
                  <option value="conta_remunerada">Conta Remunerada</option>
                  <option value="etf_rf">ETF Renda Fixa</option>
                  <option value="poupanca">Poupança</option>
                  <option value="outro">Outro</option>
                </select>

                <label className="flex items-center gap-2 text-xs text-[#8A94A6]">
                  <input
                    type="checkbox"
                    checked={isTaxFree}
                    onChange={(e) => setIsTaxFree(e.target.checked)}
                    className="h-4 w-4 accent-[#2CE5A7]"
                  />
                  Isento de IR
                </label>
              </div>

              <button
                type="submit"
                className="h-11 w-full rounded-full bg-[#2CE5A7] text-xs font-bold text-[#060709]"
              >
                Adicionar à carteira
              </button>
            </form>
          )}

          {investments.length === 0 ? (
            <div className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-8 text-center">
              <TrendingUp className="mx-auto h-7 w-7 text-[#5B6475]" />
              <p className="mt-2 text-sm font-semibold text-[#F8FAFC]">
                Nenhum investimento cadastrado
              </p>
              <p className="mt-1 text-xs text-[#8A94A6]">
                Cadastre seu CDB do C6, Tesouro Selic ou caixinhas aqui.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#1F2430] overflow-hidden rounded-2xl border border-[#1F2430] bg-[#0D0F14]">
              {investments.map((inv) => {
                const liq = LIQUIDITY_LABELS[inv.liquidity];
                return (
                  <div key={inv.id} className="flex items-center justify-between p-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#F8FAFC]">{inv.name}</p>
                        <span className="shrink-0 rounded-full border border-[#1F2430] bg-[#14171F] px-2 py-0.5 text-[10px] font-bold text-[#8A94A6]">
                          {liq.short}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#8A94A6]">
                        {inv.institution} • {inv.rateLabel} {inv.isTaxFree ? '• Isento IR' : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-sm font-bold text-[#2CE5A7]">
                        {formatBRL(inv.currentValue)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteInvestment(inv.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-[#5B6475] hover:bg-[#14171F] hover:text-[#F26D6D]"
                        aria-label="Excluir investimento"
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
