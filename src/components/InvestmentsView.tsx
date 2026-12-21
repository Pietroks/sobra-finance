'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Lock,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { InvestmentItem, InvestmentType, LiquidityTier, MarketRates } from '../types/finance';
import {
  createId,
  formatBRL,
  formatCurrencyMask,
  formatPercent,
  getTodayISO,
  LIQUIDITY_LABELS,
  numberToCurrencyMask,
  parseBRLInput,
} from '../lib/format';
import { weightedAppliedAt } from '../lib/health';
import { AnnualBoxes } from './AnnualBoxes';
import {
  buildPersonalizedPlan,
  estimatePortfolioYield,
  parseCdiPercentage,
  RESEARCHED_INVESTMENTS,
  simulateInvestment,
} from '../lib/investmentResearch';

export type InvestmentSubTab = 'suggestions' | 'simulator' | 'portfolio';

interface InvestmentsViewProps {
  investments: InvestmentItem[];
  rates: MarketRates;
  monthlyMandatoryExpenses: number;
  freeSurplusThisMonth: number;
  typicalMonthlySurplus: number;
  initialSubTab?: InvestmentSubTab;
  hideValues: boolean;
  onAddInvestment: (item: InvestmentItem) => Promise<boolean>;
  onUpdateInvestment: (id: string, patch: Partial<InvestmentItem>) => Promise<boolean>;
  onAdjustAccountBalance: (delta: number, invName: string) => Promise<boolean>;
  onRedeemInvestment: (id: string, amount: number, toAccount: boolean) => Promise<boolean>;
  onDeleteInvestment: (id: string) => void;
  onRefreshRates: () => Promise<void>;
}

const HORIZON_OPTIONS = [
  { days: 30, label: '30 dias' },
  { days: 90, label: '3 meses' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '1 ano' },
];

export function InvestmentsView({
  investments,
  rates,
  monthlyMandatoryExpenses,
  freeSurplusThisMonth,
  typicalMonthlySurplus,
  initialSubTab = 'suggestions',
  hideValues,
  onAddInvestment,
  onUpdateInvestment,
  onAdjustAccountBalance,
  onRedeemInvestment,
  onDeleteInvestment,
  onRefreshRates,
}: InvestmentsViewProps) {
  const [subTab, setSubTab] = useState<InvestmentSubTab>(initialSubTab);
  const [refreshingRates, setRefreshingRates] = useState(false);
  const [simAmountStr, setSimAmountStr] = useState(() =>
    !hideValues && freeSurplusThisMonth > 100
      ? numberToCurrencyMask(Math.round(freeSurplusThisMonth))
      : numberToCurrencyMask(1000)
  );
  const [simDays, setSimDays] = useState(180);

  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState<'investment' | 'goal'>('investment');
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [type, setType] = useState<InvestmentType>('cdb_liquidez');
  const [amountStr, setAmountStr] = useState('');
  const [targetAmountStr, setTargetAmountStr] = useState('');
  const [monthlyGoalStr, setMonthlyGoalStr] = useState('');
  const [cdiPctStr, setCdiPctStr] = useState('100');
  const [liquidity, setLiquidity] = useState<LiquidityTier>('imediata_d0');
  const [isTaxFree, setIsTaxFree] = useState(false);

  const [editingInvId, setEditingInvId] = useState<string | null>(null);
  const [editInvMode, setEditInvMode] = useState<'deposit' | 'withdraw' | 'balance' | 'details'>(
    'deposit'
  );
  // Aporte sai da conta / resgate volta para a conta (ajusta o saldo em conta automaticamente)
  const [editLinkAccount, setEditLinkAccount] = useState(true);
  const [editCurrentValStr, setEditCurrentValStr] = useState('');
  const [editAmountInvestedStr, setEditAmountInvestedStr] = useState('');
  const [editName, setEditName] = useState('');
  const [editInstitution, setEditInstitution] = useState('');
  const [editType, setEditType] = useState<InvestmentType>('cdb_liquidez');
  const [editCdiPctStr, setEditCdiPctStr] = useState('100');
  const [editLiquidity, setEditLiquidity] = useState<LiquidityTier>('imediata_d0');
  const [editIsTaxFree, setEditIsTaxFree] = useState(false);
  const [editTargetStr, setEditTargetStr] = useState('');
  const [editMonthlyStr, setEditMonthlyStr] = useState('');
  const [invError, setInvError] = useState<string | null>(null);
  const [editInvError, setEditInvError] = useState<string | null>(null);
  const [savingInv, setSavingInv] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (hideValues) {
      setSimAmountStr(numberToCurrencyMask(1000));
    } else if (freeSurplusThisMonth > 100) {
      setSimAmountStr(numberToCurrencyMask(Math.round(freeSurplusThisMonth)));
    }
  }, [freeSurplusThisMonth, hideValues]);

  const yieldMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof estimatePortfolioYield>>();
    for (const inv of investments) {
      map.set(inv.id, estimatePortfolioYield(inv, rates));
    }
    return map;
  }, [investments, rates]);

  const totalCurrent = investments.reduce(
    (s, i) => s + (yieldMap.get(i.id)?.estimatedCurrentValue ?? i.currentValue),
    0
  );
  const totalInvested = investments.reduce((s, i) => s + i.amountInvested, 0);
  const totalGain = Number((totalCurrent - totalInvested).toFixed(2));
  const totalMonthlyNetYield = Number(
    investments.reduce((s, i) => s + (yieldMap.get(i.id)?.estimatedMonthlyNet ?? 0), 0).toFixed(2)
  );

  const plan = useMemo(
    () =>
      buildPersonalizedPlan(
        monthlyMandatoryExpenses,
        // Usa o valor estimado de hoje (saldo salvo + rendimento líquido desde a última atualização)
        investments.map((i) => ({
          ...i,
          currentValue: yieldMap.get(i.id)?.estimatedCurrentValue ?? i.currentValue,
        })),
        typicalMonthlySurplus
      ),
    [monthlyMandatoryExpenses, investments, typicalMonthlySurplus, yieldMap]
  );

  const simAmount = Math.max(0, parseBRLInput(simAmountStr) || 0);

  const simulationRows = useMemo(() => {
    return RESEARCHED_INVESTMENTS.map((opt) => simulateInvestment(opt, simAmount, simDays, rates))
      .sort((a, b) => {
        if (a.isLockedForHorizon !== b.isLockedForHorizon) {
          return a.isLockedForHorizon ? 1 : -1;
        }
        return b.netProfit - a.netProfit;
      });
  }, [simAmount, simDays, rates]);

  async function handleRefreshClick() {
    setRefreshingRates(true);
    await onRefreshRates();
    setRefreshingRates(false);
  }

  async function handleSaveInvestment(e: React.FormEvent) {
    e.preventDefault();
    if (savingInv) return;
    setInvError(null);
    const isGoal = addMode === 'goal';
    const val = amountStr.trim() === '' && isGoal ? 0 : parseBRLInput(amountStr);
    const targetVal = targetAmountStr.trim() ? parseBRLInput(targetAmountStr) : 0;
    const monthlyVal = monthlyGoalStr.trim() ? parseBRLInput(monthlyGoalStr) : 0;

    if (!name.trim()) {
      setInvError(isGoal ? 'Informe o nome do cofrinho (ex: TV Nova).' : 'Informe o nome do investimento.');
      return;
    }
    if (isGoal) {
      if (!Number.isFinite(val) || val < 0) {
        setInvError('Informe um valor inicial válido (zero ou maior).');
        return;
      }
      if ((!Number.isFinite(targetVal) || targetVal <= 0) && (!Number.isFinite(monthlyVal) || monthlyVal <= 0)) {
        setInvError('Informe a meta total ou quanto pretende guardar por mês.');
        return;
      }
    } else if (!Number.isFinite(val) || val <= 0) {
      setInvError('Informe um valor investido maior que zero.');
      return;
    }

    const parsedCdi = Number(cdiPctStr.replace(',', '.'));
    const safeCdi =
      type === 'poupanca'
        ? null
        : Number.isFinite(parsedCdi) && parsedCdi > 0
          ? parsedCdi
          : 100;
    const computedRateLabel =
      !isGoal && type === 'poupanca'
        ? 'Poupança'
        : `${String(safeCdi ?? 100).replace('.', ',')}% CDI`;

    setSavingInv(true);
    const ok = await onAddInvestment({
      id: createId('inv'),
      name: name.trim(),
      institution: institution.trim() || (isGoal ? 'C6 Carbon DI' : 'C6 Bank'),
      type: isGoal ? 'outro' : type,
      amountInvested: val,
      currentValue: val,
      rateLabel: computedRateLabel,
      cdiPercentage: isGoal ? 100 : (safeCdi ?? undefined),
      isTaxFree: isGoal ? false : isTaxFree,
      liquidity: isGoal ? 'imediata_d0' : liquidity,
      startDate: getTodayISO(),
      targetAmount: isGoal && targetVal > 0 ? targetVal : null,
      monthlyGoal: isGoal && monthlyVal > 0 ? monthlyVal : null,
    });
    setSavingInv(false);

    if (ok) {
      setName('');
      setInstitution('');
      setCdiPctStr('100');
      setAmountStr('');
      setTargetAmountStr('');
      setMonthlyGoalStr('');
      setShowAddForm(false);
      setSubTab('portfolio');
    } else {
      setInvError('Não foi possível registrar. Tente novamente.');
    }
  }

  function openInvEditor(
    inv: InvestmentItem,
    mode: 'deposit' | 'withdraw' | 'balance' | 'details' = 'deposit'
  ) {
    setEditInvError(null);
    setEditLinkAccount(true);
    setEditingInvId(inv.id);
    setEditInvMode(mode);
    const estVal = yieldMap.get(inv.id)?.estimatedCurrentValue ?? inv.currentValue;
    setEditCurrentValStr(mode === 'balance' ? numberToCurrencyMask(estVal) : '');
    setEditAmountInvestedStr(numberToCurrencyMask(inv.amountInvested));
    setEditName(inv.name);
    setEditInstitution(inv.institution);
    setEditType(inv.type);
    const parsedCdi = parseCdiPercentage(inv);
    setEditCdiPctStr(parsedCdi !== null ? String(parsedCdi).replace('.', ',') : '100');
    setEditLiquidity(inv.liquidity);
    setEditIsTaxFree(inv.isTaxFree);
    setEditTargetStr(inv.targetAmount ? numberToCurrencyMask(inv.targetAmount) : '');
    setEditMonthlyStr(inv.monthlyGoal ? numberToCurrencyMask(inv.monthlyGoal) : '');
  }

  async function handleSaveCurrentValue(inv: InvestmentItem) {
    if (savingInv) return;
    setEditInvError(null);

    if (editInvMode === 'details') {
      if (!editName.trim()) {
        setEditInvError('Informe o nome do investimento.');
        return;
      }
      const parsedCdi = Number(editCdiPctStr.replace(',', '.'));
      const safeCdi =
        editType === 'poupanca'
          ? null
          : Number.isFinite(parsedCdi) && parsedCdi > 0
            ? parsedCdi
            : 100;
      const computedRateLabel =
        editType === 'poupanca'
          ? 'Poupança'
          : `${String(safeCdi ?? 100).replace('.', ',')}% CDI`;
      const targetVal = editTargetStr.trim() ? parseBRLInput(editTargetStr) : 0;
      const monthlyVal = editMonthlyStr.trim() ? parseBRLInput(editMonthlyStr) : 0;
      const appliedVal =
        editAmountInvestedStr.trim() === '' ? 0 : parseBRLInput(editAmountInvestedStr);

      setSavingInv(true);
      const ok = await onUpdateInvestment(inv.id, {
        name: editName.trim(),
        institution: editInstitution.trim() || 'C6 Bank',
        type: editType,
        rateLabel: computedRateLabel,
        cdiPercentage: safeCdi ?? undefined,
        ...(Number.isFinite(appliedVal) && appliedVal >= 0 ? { amountInvested: appliedVal } : {}),
        liquidity: editLiquidity,
        isTaxFree: editType === 'poupanca' ? true : editIsTaxFree,
        targetAmount: Number.isFinite(targetVal) && targetVal > 0 ? targetVal : null,
        monthlyGoal: Number.isFinite(monthlyVal) && monthlyVal > 0 ? monthlyVal : null,
      });
      setSavingInv(false);
      if (ok) {
        setEditingInvId(null);
      } else {
        setEditInvError('Não foi possível salvar os dados.');
      }
      return;
    }

    const val =
      editInvMode === 'balance' && editCurrentValStr.trim() === ''
        ? 0
        : parseBRLInput(editCurrentValStr);
    const isMovement = editInvMode === 'deposit' || editInvMode === 'withdraw';
    if (!Number.isFinite(val) || (isMovement ? val <= 0 : val < 0)) {
      setEditInvError(
        editInvMode === 'deposit'
          ? 'Informe um valor de aporte maior que zero.'
          : editInvMode === 'withdraw'
            ? 'Informe um valor de resgate maior que zero.'
            : 'Informe um saldo válido (zero ou maior).'
      );
      return;
    }
    const estVal = yieldMap.get(inv.id)?.estimatedCurrentValue ?? inv.currentValue;
    if (editInvMode === 'withdraw' && val > estVal + 0.005) {
      setEditInvError('O resgate não pode ser maior que o saldo do investimento.');
      return;
    }
    if (editInvMode === 'withdraw' && val >= estVal - 0.005) {
      // Resgate total: remove o investimento da carteira
      setSavingInv(true);
      const redeemed = await onRedeemInvestment(
        inv.id,
        Number(estVal.toFixed(2)),
        editLinkAccount
      );
      setSavingInv(false);
      if (redeemed) {
        setEditingInvId(null);
      } else {
        setEditInvError('Não foi possível resgatar. Tente novamente.');
      }
      return;
    }
    let patch: Partial<InvestmentItem>;
    if (editInvMode === 'deposit') {
      // Data média ponderada das aplicações: o dinheiro novo começa na faixa de IR de 22,5%
      const today = getTodayISO();
      const appliedAt = weightedAppliedAt(inv.appliedAt || inv.startDate || today, estVal, val, today);
      patch = {
        amountInvested: Number((inv.amountInvested + val).toFixed(2)),
        currentValue: Number((estVal + val).toFixed(2)),
        startDate: today,
        appliedAt,
      };
    } else if (editInvMode === 'withdraw') {
      // Reduz o valor aplicado na mesma proporção do resgate (mantém o lucro proporcional)
      const share = estVal > 0 ? Math.min(1, val / estVal) : 1;
      patch = {
        amountInvested: Number(Math.max(0, inv.amountInvested * (1 - share)).toFixed(2)),
        currentValue: Number(Math.max(0, estVal - val).toFixed(2)),
        startDate: getTodayISO(),
      };
    } else {
      patch = {
        currentValue: val,
        startDate: getTodayISO(),
      };
    }
    setSavingInv(true);
    const ok = await onUpdateInvestment(inv.id, patch);
    let accountOk = true;
    if (ok && isMovement && editLinkAccount) {
      accountOk = await onAdjustAccountBalance(editInvMode === 'deposit' ? -val : val, inv.name);
    }
    setSavingInv(false);
    if (ok && accountOk) {
      setEditingInvId(null);
    } else if (ok) {
      setEditingInvId(null);
    } else {
      setEditInvError('Não foi possível salvar. Tente novamente.');
    }
  }

  function handlePrefillFromSimulator(opt: (typeof RESEARCHED_INVESTMENTS)[number]) {
    setAddMode('investment');
    setName(opt.name);
    setInstitution(opt.institution);
    setAmountStr(simAmount > 0 ? numberToCurrencyMask(simAmount) : '');
    setCdiPctStr(opt.cdiPercent ? String(opt.cdiPercent).replace('.', ',') : '100');
    setLiquidity(opt.liquidity);
    setIsTaxFree(opt.isTaxFree);
    setType(
      opt.id.startsWith('cdb')
        ? 'cdb_liquidez'
        : opt.id === 'tesouro_selic'
          ? 'tesouro_selic'
          : opt.id.startsWith('lci')
            ? 'lci_lca'
            : opt.id.startsWith('etf')
              ? 'etf_rf'
              : opt.id === 'poupanca'
                ? 'poupanca'
                : 'outro'
    );
    setShowAddForm(true);
    setSubTab('portfolio');
  }

  return (
    <div className="space-y-5 pb-28">
      <section className="pt-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
              Patrimônio investido
            </span>
            <h1 className="font-mono-num mt-1.5 text-3xl font-bold text-ink">
              {formatBRL(totalCurrent, hideValues)}
            </h1>
            {(totalGain !== 0 || totalMonthlyNetYield > 0) && (
              <p className="font-mono-num mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold">
                {totalGain !== 0 && (
                  <span className={totalGain >= 0 ? 'text-mint' : 'text-coral'}>
                    {totalGain >= 0 ? '+' : ''}
                    {formatBRL(totalGain, hideValues)} lucro
                  </span>
                )}
                {totalMonthlyNetYield > 0 && (
                  <span className="text-ink-secondary">
                    ~+{formatBRL(totalMonthlyNetYield, hideValues)}/mês líq.
                  </span>
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={refreshingRates}
            onClick={handleRefreshClick}
            className="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-mint ${refreshingRates ? 'animate-spin' : ''}`}
            />
            BCB {rates.source === 'bcb_live' ? 'Ao vivo' : 'Ref.'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-hairline rounded-2xl border border-hairline bg-surface py-2.5 text-center">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
              Selic
            </p>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-ink">
              {formatPercent(rates.selic)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
              CDI
            </p>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-mint">
              {formatPercent(rates.cdi)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
              IPCA 12m
            </p>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-amber-bill">
              {formatPercent(rates.ipca12m)}
            </p>
          </div>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Seções de investimentos"
        className="grid grid-cols-3 gap-1 rounded-full border border-hairline bg-surface p-1"
      >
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
            role="tab"
            aria-selected={subTab === key}
            onClick={() => setSubTab(key)}
            className={`h-11 rounded-full text-xs font-bold transition ${
              subTab === key ? 'bg-ink text-obsidian' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'suggestions' && (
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
      )}

      {subTab === 'simulator' && (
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
      )}

      {subTab === 'portfolio' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
              Meus investimentos
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="flex h-11 items-center gap-1 rounded-full bg-mint px-4 text-xs font-bold text-obsidian"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              Registrar
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSaveInvestment}
              className="space-y-3 rounded-2xl border border-hairline bg-surface p-4"
            >
              <div className="grid grid-cols-2 gap-1.5 rounded-full border border-hairline bg-obsidian p-1">
                <button
                  type="button"
                  aria-pressed={addMode === 'investment'}
                  onClick={() => {
                    setAddMode('investment');
                    setInvError(null);
                  }}
                  className={`h-11 whitespace-nowrap rounded-full px-2 text-xs font-bold transition ${
                    addMode === 'investment'
                      ? 'bg-ink text-obsidian'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Reserva / CDB
                </button>
                <button
                  type="button"
                  aria-pressed={addMode === 'goal'}
                  onClick={() => {
                    setAddMode('goal');
                    setInvError(null);
                  }}
                  className={`h-11 whitespace-nowrap rounded-full px-2 text-xs font-bold transition ${
                    addMode === 'goal'
                      ? 'bg-mint text-obsidian'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Cofrinho / Meta
                </button>
              </div>

              {invError && (
                <p role="alert" className="text-xs font-semibold text-coral">
                  {invError}
                </p>
              )}

              <div>
                <label htmlFor="inv-name" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                  {addMode === 'goal' ? 'Objetivo do cofrinho' : 'Nome do investimento'}
                </label>
                <input
                  id="inv-name"
                  type="text"
                  placeholder={
                    addMode === 'goal'
                      ? 'Ex: TV Nova, Viagem, Celular...'
                      : 'Ex: CDB Liquidez Diária, Limite Garantido...'
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-inst" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {addMode === 'goal' ? 'Onde fica guardado' : 'Banco / Corretora'}
                  </label>
                  <input
                    id="inv-inst"
                    type="text"
                    placeholder={addMode === 'goal' ? 'Ex: C6 Carbon DI' : 'Ex: C6, Nubank, Sofisa'}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="inv-amount" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {addMode === 'goal' ? 'Já guardado (R$)' : 'Valor atual (R$)'}
                  </label>
                  <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                    <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                    <input
                      id="inv-amount"
                      type="text"
                      inputMode="numeric"
                      placeholder="0,00"
                      value={amountStr}
                      onChange={(e) => setAmountStr(formatCurrencyMask(e.target.value))}
                      required={addMode === 'investment'}
                      className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {addMode === 'goal' ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inv-target" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Meta total (R$)
                      </label>
                      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                        <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                        <input
                          id="inv-target"
                          type="text"
                          inputMode="numeric"
                          placeholder="0,00"
                          value={targetAmountStr}
                          onChange={(e) => setTargetAmountStr(formatCurrencyMask(e.target.value))}
                          className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="inv-monthly-goal" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Guardar / mês (opcional)
                      </label>
                      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                        <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                        <input
                          id="inv-monthly-goal"
                          type="text"
                          inputMode="numeric"
                          placeholder="0,00"
                          value={monthlyGoalStr}
                          onChange={(e) => setMonthlyGoalStr(formatCurrencyMask(e.target.value))}
                          className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink-secondary">
                    Se preencher <strong className="text-ink">Guardar / mês</strong>, o cofrinho
                    aparece no Início em <span className="font-semibold text-mint">Menta</span> para
                    guardar em 1 toque — sem contar como conta obrigatória.
                  </p>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inv-rate" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Rendimento
                      </label>
                      {type === 'poupanca' ? (
                        <div className="flex h-11 items-center rounded-xl border border-hairline bg-obsidian/60 px-3 text-xs font-medium text-ink-secondary">
                          Regra oficial da Poupança
                        </div>
                      ) : (
                        <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                          <input
                            id="inv-rate"
                            type="text"
                            inputMode="decimal"
                            placeholder="100"
                            value={cdiPctStr}
                            onChange={(e) =>
                              setCdiPctStr(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))
                            }
                            className="font-mono-num w-full min-w-0 bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                          />
                          <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-ink-muted">
                            % do CDI
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label htmlFor="inv-liq" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Resgate / Liquidez
                      </label>
                      <select
                        id="inv-liq"
                        value={liquidity}
                        onChange={(e) => setLiquidity(e.target.value as LiquidityTier)}
                        className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink focus:border-mint focus:outline-none"
                      >
                        <option value="imediata_d0">Liquidez Imediata (D+0)</option>
                        <option value="d1">Resgate D+1</option>
                        <option value="curto_6m">Curto Prazo (6m)</option>
                        <option value="medio_12m">Médio Prazo (12m)</option>
                        <option value="longo">Longo Prazo (+2a)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <div className="flex-1">
                      <label htmlFor="inv-type" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Tipo
                      </label>
                      <select
                        id="inv-type"
                        value={type}
                        onChange={(e) => {
                          const next = e.target.value as InvestmentType;
                          setType(next);
                          setIsTaxFree(next === 'lci_lca' || next === 'poupanca');
                        }}
                        className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink"
                      >
                        <option value="cdb_liquidez">CDB Liquidez Diária</option>
                        <option value="tesouro_selic">Tesouro Selic</option>
                        <option value="lci_lca">LCI / LCA</option>
                        <option value="conta_remunerada">Conta Remunerada</option>
                        <option value="etf_rf">ETF Renda Fixa</option>
                        <option value="poupanca">Poupança</option>
                        <option value="outro">Outro</option>
                      </select>
                    </div>

                    <label
                      htmlFor="inv-taxfree"
                      className="flex min-h-[44px] items-center gap-2 text-xs text-ink-secondary"
                    >
                      <input
                        id="inv-taxfree"
                        type="checkbox"
                        checked={isTaxFree}
                        onChange={(e) => setIsTaxFree(e.target.checked)}
                        className="h-4 w-4 accent-mint"
                      />
                      Isento IR
                    </label>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={savingInv}
                className="h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
              >
                {savingInv
                  ? 'Salvando...'
                  : addMode === 'goal'
                    ? 'Criar cofrinho'
                    : 'Adicionar à carteira'}
              </button>
            </form>
          )}

          {investments.length === 0 ? (
            <div className="rounded-2xl border border-hairline bg-surface p-8 text-center">
              <TrendingUp className="mx-auto h-7 w-7 text-ink-muted" />
              <p className="mt-2 text-sm font-semibold text-ink">Nenhum investimento cadastrado</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Cadastre seu CDB do C6, Tesouro Selic ou caixinhas aqui.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
              {investments.map((inv) => {
                const liq = LIQUIDITY_LABELS[inv.liquidity];
                const isEditing = editingInvId === inv.id;
                const est = yieldMap.get(inv.id);
                const displayCurrent = est?.estimatedCurrentValue ?? inv.currentValue;
                const displayGain = est?.totalNetGain ?? Number((inv.currentValue - inv.amountInvested).toFixed(2));
                const monthlyNet = est?.estimatedMonthlyNet ?? 0;
                const isGoal = Boolean((inv.targetAmount ?? 0) > 0 || (inv.monthlyGoal ?? 0) > 0);
                const targetAmt = inv.targetAmount ?? 0;
                const pct = targetAmt > 0 ? Math.min(100, Math.round((displayCurrent / targetAmt) * 100)) : 0;
                const remaining = targetAmt > 0 ? Math.max(0, targetAmt - displayCurrent) : 0;
                const monthsLeft =
                  remaining > 0 && (inv.monthlyGoal ?? 0) > 0
                    ? Math.ceil(remaining / (inv.monthlyGoal as number))
                    : 0;

                return (
                  <div key={inv.id} className="space-y-2.5 p-4">
                    {/* Linha 1: Nome + Saldo (sem espremer no celular) */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        {isGoal && <PiggyBank className="h-4 w-4 shrink-0 text-mint" />}
                        <p className="min-w-0 truncate text-[15px] font-bold text-ink">{inv.name}</p>
                      </div>
                      <span className="font-mono-num shrink-0 whitespace-nowrap text-[15px] font-bold text-mint">
                        {formatBRL(displayCurrent, hideValues)}
                      </span>
                    </div>

                    {/* Barra de progresso para Cofrinhos com meta */}
                    {isGoal && targetAmt > 0 && (
                      <div className="space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                          <div
                            className="h-full rounded-full bg-mint transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                          <span>
                            Meta {formatBRL(targetAmt, hideValues)} ({pct}%)
                          </span>
                          <span className="whitespace-nowrap">
                            {remaining <= 0
                              ? 'Meta atingida!'
                              : monthsLeft > 0
                                ? `~${monthsLeft} ${monthsLeft === 1 ? 'mês' : 'meses'}`
                                : `Faltam ${formatBRL(remaining, hideValues)}`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Quando o saldo foi conferido com o banco e quanto o app estimou desde então */}
                    {inv.startDate && (
                      <p className="text-[11px] text-ink-muted">
                        {(est?.accruedNet ?? 0) > 0
                          ? `Conferido com o banco em ${inv.startDate.slice(8, 10)}/${inv.startDate.slice(5, 7)} • +${formatBRL(est?.accruedNet ?? 0, hideValues)} estimado desde então (líquido)`
                          : `Conferido com o banco em ${inv.startDate.slice(8, 10)}/${inv.startDate.slice(5, 7)} (valor líquido)`}
                      </p>
                    )}

                    {/* Linha 2: Detalhes + Ações limpas */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
                        <span className="truncate">
                          {inv.institution}
                          {isGoal && (inv.monthlyGoal ?? 0) > 0
                            ? ` • ${formatBRL(inv.monthlyGoal as number, hideValues)}/mês`
                            : ` • ${inv.rateLabel}`}
                        </span>
                        {displayGain !== 0 && (
                          <span
                            className={`font-mono-num shrink-0 text-[11px] font-semibold ${
                              displayGain > 0 ? 'text-mint' : 'text-coral'
                            }`}
                          >
                            {displayGain > 0 ? '+' : ''}
                            {formatBRL(displayGain, hideValues)}
                          </span>
                        )}
                        {monthlyNet > 0 && (
                          <span className="font-mono-num shrink-0 text-[11px] text-ink-muted">
                            ~+{formatBRL(monthlyNet, hideValues)}/mês
                          </span>
                        )}
                        <span className="shrink-0 rounded-full border border-hairline bg-surface-elevated px-2 py-0.5 text-[10px] font-bold text-ink-secondary">
                          {isGoal ? 'Cofrinho' : liq.short}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openInvEditor(inv, 'deposit')}
                          className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-secondary hover:text-ink"
                          aria-label={`Aportar ou editar ${inv.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteInvestment(inv.id)}
                          className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-muted hover:text-coral"
                          aria-label={`Excluir ${inv.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveCurrentValue(inv);
                        }}
                        className="mt-2 space-y-2.5 border-t border-hairline pt-3"
                      >
                        {editInvError && (
                          <p role="alert" className="text-xs font-semibold text-coral">
                            {editInvError}
                          </p>
                        )}
                        <div className="grid grid-cols-4 gap-1 rounded-full border border-hairline bg-obsidian p-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditInvError(null);
                              setEditInvMode('deposit');
                              setEditCurrentValStr('');
                            }}
                            className={`h-11 whitespace-nowrap rounded-full px-1 text-xs font-bold ${
                              editInvMode === 'deposit'
                                ? 'bg-mint text-obsidian'
                                : 'text-ink-secondary'
                            }`}
                          >
                            + Aporte
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditInvError(null);
                              setEditInvMode('withdraw');
                              setEditCurrentValStr('');
                            }}
                            className={`h-11 whitespace-nowrap rounded-full px-1 text-xs font-bold ${
                              editInvMode === 'withdraw'
                                ? 'bg-amber-bill text-obsidian'
                                : 'text-ink-secondary'
                            }`}
                          >
                            − Resgate
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditInvError(null);
                              setEditInvMode('balance');
                              setEditCurrentValStr(numberToCurrencyMask(displayCurrent));
                            }}
                            className={`h-11 whitespace-nowrap rounded-full px-1 text-xs font-bold ${
                              editInvMode === 'balance'
                                ? 'bg-ink text-obsidian'
                                : 'text-ink-secondary'
                            }`}
                          >
                            Saldo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditInvError(null);
                              setEditInvMode('details');
                            }}
                            className={`h-11 whitespace-nowrap rounded-full px-1 text-xs font-bold ${
                              editInvMode === 'details'
                                ? 'bg-ink text-obsidian'
                                : 'text-ink-secondary'
                            }`}
                          >
                            Dados
                          </button>
                        </div>

                        {editInvMode === 'details' ? (
                          <div className="space-y-2.5">
                            <div>
                              <label
                                htmlFor={`edit-inv-name-${inv.id}`}
                                className="mb-1 block text-[11px] font-medium text-ink-secondary"
                              >
                                Nome
                              </label>
                              <input
                                id={`edit-inv-name-${inv.id}`}
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-sm text-ink focus:border-mint focus:outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label
                                  htmlFor={`edit-inv-inst-${inv.id}`}
                                  className="mb-1 block text-[11px] font-medium text-ink-secondary"
                                >
                                  Banco / Onde fica
                                </label>
                                <input
                                  id={`edit-inv-inst-${inv.id}`}
                                  type="text"
                                  value={editInstitution}
                                  onChange={(e) => setEditInstitution(e.target.value)}
                                  className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-sm text-ink focus:border-mint focus:outline-none"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`edit-inv-cdi-${inv.id}`}
                                  className="mb-1 block text-[11px] font-medium text-ink-secondary"
                                >
                                  Rendimento
                                </label>
                                {editType === 'poupanca' ? (
                                  <div className="flex h-11 items-center rounded-xl border border-hairline bg-obsidian/60 px-3 text-xs text-ink-secondary">
                                    Poupança
                                  </div>
                                ) : (
                                  <div className="flex h-11 items-center gap-1 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                                    <input
                                      id={`edit-inv-cdi-${inv.id}`}
                                      type="text"
                                      inputMode="decimal"
                                      placeholder="100"
                                      value={editCdiPctStr}
                                      onChange={(e) =>
                                        setEditCdiPctStr(
                                          e.target.value.replace(/[^\d.,]/g, '').slice(0, 6)
                                        )
                                      }
                                      className="font-mono-num w-full min-w-0 bg-transparent text-sm font-bold text-ink focus:outline-none"
                                    />
                                    <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-ink-muted">
                                      % CDI
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label
                                  htmlFor={`edit-inv-type-${inv.id}`}
                                  className="mb-1 block text-[11px] font-medium text-ink-secondary"
                                >
                                  Tipo
                                </label>
                                <select
                                  id={`edit-inv-type-${inv.id}`}
                                  value={editType}
                                  onChange={(e) => {
                                    const next = e.target.value as InvestmentType;
                                    setEditType(next);
                                    if (next === 'lci_lca' || next === 'poupanca') {
                                      setEditIsTaxFree(true);
                                    }
                                  }}
                                  className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-2.5 text-xs text-ink"
                                >
                                  <option value="cdb_liquidez">CDB Liq. Diária</option>
                                  <option value="tesouro_selic">Tesouro Selic</option>
                                  <option value="lci_lca">LCI / LCA</option>
                                  <option value="conta_remunerada">Conta Remunerada</option>
                                  <option value="etf_rf">ETF Renda Fixa</option>
                                  <option value="poupanca">Poupança</option>
                                  <option value="outro">Outro / Fundo DI</option>
                                </select>
                              </div>
                              <div>
                                <label
                                  htmlFor={`edit-inv-liq-${inv.id}`}
                                  className="mb-1 block text-[11px] font-medium text-ink-secondary"
                                >
                                  Liquidez
                                </label>
                                <select
                                  id={`edit-inv-liq-${inv.id}`}
                                  value={editLiquidity}
                                  onChange={(e) =>
                                    setEditLiquidity(e.target.value as LiquidityTier)
                                  }
                                  className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-2.5 text-xs text-ink"
                                >
                                  <option value="imediata_d0">Imediata (D+0)</option>
                                  <option value="d1">Resgate D+1</option>
                                  <option value="curto_6m">Curto (6m)</option>
                                  <option value="medio_12m">Médio (12m)</option>
                                  <option value="longo">Longo (+2a)</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label
                                  htmlFor={`edit-inv-applied-${inv.id}`}
                                  className="mb-1 block text-[11px] font-medium text-ink-secondary"
                                >
                                  Valor aplicado (R$)
                                </label>
                                <div className="flex h-11 items-center gap-1 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                                  <span className="font-mono-num text-xs font-bold text-ink-muted">
                                    R$
                                  </span>
                                  <input
                                    id={`edit-inv-applied-${inv.id}`}
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="0,00"
                                    value={editAmountInvestedStr}
                                    onChange={(e) =>
                                      setEditAmountInvestedStr(formatCurrencyMask(e.target.value))
                                    }
                                    className="font-mono-num w-full min-w-0 bg-transparent text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                                  />
                                </div>
                              </div>
                              <div>
                                <label
                                  htmlFor={`edit-inv-target-${inv.id}`}
                                  className="mb-1 block text-[11px] font-medium text-ink-secondary"
                                >
                                  Meta total (opcional)
                                </label>
                                <div className="flex h-11 items-center gap-1 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                                  <span className="font-mono-num text-xs font-bold text-ink-muted">
                                    R$
                                  </span>
                                  <input
                                    id={`edit-inv-target-${inv.id}`}
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="0,00"
                                    value={editTargetStr}
                                    onChange={(e) =>
                                      setEditTargetStr(formatCurrencyMask(e.target.value))
                                    }
                                    className="font-mono-num w-full min-w-0 bg-transparent text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                            <div>
                              <label
                                htmlFor={`edit-inv-monthly-${inv.id}`}
                                className="mb-1 block text-[11px] font-medium text-ink-secondary"
                              >
                                Guardar / mês (opcional — cofrinho)
                              </label>
                              <div className="flex h-11 items-center gap-1 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                                <span className="font-mono-num text-xs font-bold text-ink-muted">
                                  R$
                                </span>
                                <input
                                  id={`edit-inv-monthly-${inv.id}`}
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="0,00"
                                  value={editMonthlyStr}
                                  onChange={(e) =>
                                    setEditMonthlyStr(formatCurrencyMask(e.target.value))
                                  }
                                  className="font-mono-num w-full min-w-0 bg-transparent text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <label
                                htmlFor={`edit-inv-tax-${inv.id}`}
                                className="flex min-h-[44px] items-center gap-2 text-xs text-ink-secondary"
                              >
                                <input
                                  id={`edit-inv-tax-${inv.id}`}
                                  type="checkbox"
                                  checked={editIsTaxFree}
                                  onChange={(e) => setEditIsTaxFree(e.target.checked)}
                                  className="h-4 w-4 accent-mint"
                                />
                                Isento de IR
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingInvId(null)}
                                  className="flex h-11 items-center gap-1 rounded-full border border-hairline bg-surface-elevated px-3.5 text-xs font-semibold text-ink-secondary"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  disabled={savingInv}
                                  className="flex h-11 items-center gap-1 rounded-full bg-mint px-4 text-xs font-bold text-obsidian disabled:opacity-60"
                                >
                                  <Check className="h-4 w-4" />
                                  Salvar
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-mint/50 bg-obsidian px-3">
                              <span className="font-mono-num text-xs font-bold text-ink-muted">
                                R$
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label={
                                  editInvMode === 'deposit'
                                    ? 'Valor do novo aporte (R$)'
                                    : editInvMode === 'withdraw'
                                      ? 'Valor do resgate (R$)'
                                      : 'Novo saldo atualizado (R$)'
                                }
                                placeholder="0,00"
                                value={editCurrentValStr}
                                onChange={(e) =>
                                  setEditCurrentValStr(formatCurrencyMask(e.target.value))
                                }
                                className="font-mono-num w-full min-w-0 bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingInvId(null)}
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-secondary"
                              aria-label="Cancelar"
                            >
                              <X className="h-4 w-4" />
                            </button>
                            <button
                              type="submit"
                              disabled={savingInv}
                              className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-mint px-4 text-xs font-bold text-obsidian disabled:opacity-60"
                            >
                              <Check className="h-4 w-4" />
                              Salvar
                            </button>
                          </div>
                          {editInvMode === 'withdraw' && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditCurrentValStr(numberToCurrencyMask(displayCurrent))
                              }
                              className="flex h-11 items-center rounded-full border border-hairline bg-surface-elevated px-3.5 text-xs font-semibold text-ink"
                            >
                              Resgatar tudo ({formatBRL(displayCurrent, hideValues)}) — sai da carteira
                            </button>
                          )}
                          {(editInvMode === 'deposit' || editInvMode === 'withdraw') && (
                            <label
                              htmlFor={`edit-inv-link-${inv.id}`}
                              className="flex min-h-[44px] items-center gap-2 text-xs text-ink-secondary"
                            >
                              <input
                                id={`edit-inv-link-${inv.id}`}
                                type="checkbox"
                                checked={editLinkAccount}
                                onChange={(e) => setEditLinkAccount(e.target.checked)}
                                className="h-4 w-4 accent-mint"
                              />
                              {editInvMode === 'deposit'
                                ? 'Saiu do saldo em conta (registra nos Movimentos)'
                                : 'Voltou para o saldo em conta (registra nos Movimentos)'}
                            </label>
                          )}
                          </div>
                        )}
                      </form>
                    )}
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
