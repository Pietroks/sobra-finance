import { InvestmentItem, LiquidityTier, MarketRates } from '../types/finance';

export interface InvestmentOption {
  id: string;
  name: string;
  institution: string;
  category: 'liquidez_imediata' | 'curtissimo_prazo' | 'curto_prazo_6m' | 'referencia';
  liquidity: LiquidityTier;
  lockupDays: number; // 0 = sem carência, 180 = 6 meses
  cdiPercent?: number; // ex: 105 means 105% CDI
  fixedAnnualRate?: number; // ex: Poupança
  isTaxFree: boolean;
  fixedIrRate?: number; // ex: LFTS11 = 0.25
  exemptIof?: boolean; // ex: LFTS11 = true
  b3FeeOver10k?: boolean; // Tesouro Selic
  poupancaRule?: boolean; // Poupança: 0,5% a.m. + TR (Selic > 8,5%) ou 70% da Selic + TR
  fgcCovered: boolean;
  minInvestment: number;
  riskLevel: 'soberano' | 'baixo' | 'moderado';
  highlight: string;
  pros: string[];
  cons: string[];
  bestFor: string;
}

// Tabela regressiva oficial de IOF (dias 1 a 29)
const IOF_TABLE: Record<number, number> = {
  1: 0.96, 2: 0.93, 3: 0.90, 4: 0.86, 5: 0.83,
  6: 0.80, 7: 0.76, 8: 0.73, 9: 0.70, 10: 0.66,
  11: 0.63, 12: 0.60, 13: 0.56, 14: 0.53, 15: 0.50,
  16: 0.46, 17: 0.43, 18: 0.40, 19: 0.36, 20: 0.33,
  21: 0.30, 22: 0.26, 23: 0.23, 24: 0.20, 25: 0.16,
  26: 0.13, 27: 0.10, 28: 0.06, 29: 0.03,
};

// TR média estimada (% a.a.). Em 2026 a poupança rendeu ~0,57%–0,67% ao mês, ou seja, 0,5% + TR de ~0,1%.
const TR_ESTIMATE_ANNUAL = 1.2;

// Regra da poupança (depósitos desde 04/05/2012): Selic > 8,5% a.a. → 0,5% ao mês + TR;
// Selic ≤ 8,5% a.a. → 70% da Selic + TR.
export function poupancaAnnualRate(selic: number): number {
  const base = selic > 8.5 ? (Math.pow(1.005, 12) - 1) * 100 : selic * 0.7;
  return Number((base + TR_ESTIMATE_ANNUAL).toFixed(2));
}

export function getIrRateByDays(days: number): number {
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.20;
  if (days <= 720) return 0.175;
  return 0.15;
}

export function getIofRateByDays(days: number): number {
  if (days >= 30 || days <= 0) return 0;
  return IOF_TABLE[Math.floor(days)] ?? 0;
}

// Lei 15.588/2026: LCI/LCA emitidas até 31/12/2026 seguem isentas; as de 2027 em diante pagam 5%.
export function lciLcaIrRate(appliedIso: string): number {
  return appliedIso >= '2027-01-01' ? 0.05 : 0;
}

export const RESEARCHED_INVESTMENTS: InvestmentOption[] = [
  {
    id: 'cdb_sofisa_105',
    name: 'CDB Liquidez Diária 105% CDI',
    institution: 'Banco Sofisa Direto',
    category: 'liquidez_imediata',
    liquidity: 'imediata_d0',
    lockupDays: 0,
    cdiPercent: 105,
    isTaxFree: false,
    fgcCovered: true,
    minInvestment: 1,
    riskLevel: 'baixo',
    highlight: 'Melhor taxa recorrente com resgate imediato (D+0)',
    pros: [
      'Resgate no mesmo dia (D+0) sem carência',
      'Rende acima de 100% do CDI com aporte a partir de R$ 1',
      'Protegido pelo FGC até R$ 250 mil por instituição',
    ],
    cons: [
      'Incide IR regressivo (22,5% a 15%) e IOF antes de 30 dias',
      'Precisa abrir conta separada do C6',
    ],
    bestFor: 'Reserva de emergência principal buscando maior retorno líquido com resgate imediato.',
  },
  {
    id: 'cdb_c6_1015',
    name: 'CDB Liquidez Diária 102% CDI',
    institution: 'C6 Bank',
    category: 'liquidez_imediata',
    liquidity: 'imediata_d0',
    lockupDays: 0,
    cdiPercent: 102,
    isTaxFree: false,
    fgcCovered: true,
    minInvestment: 20,
    riskLevel: 'baixo',
    highlight: 'Máxima praticidade — direto no seu app do C6 Bank',
    pros: [
      'Já está dentro da sua conta C6 (sem transferir para outro banco)',
      'Resgate D+0 para cobrir imprevistos ou faturas',
      'Protegido pelo FGC até R$ 250 mil',
    ],
    cons: [
      'Taxa um pouco menor que Sofisa (105%) e Daycoval (104%)',
      'Incide IR regressivo e IOF antes de 30 dias',
    ],
    bestFor: 'Dinheiro do dia a dia, caixa do mês e parte de acesso ultrarrápido da reserva.',
  },
  {
    id: 'tesouro_selic',
    name: 'Tesouro Selic (LFT)',
    institution: 'Tesouro Nacional',
    category: 'liquidez_imediata',
    liquidity: 'd1',
    lockupDays: 0,
    cdiPercent: 100.7, // Selic ~0.10% acima do CDI
    isTaxFree: false,
    b3FeeOver10k: true,
    fgcCovered: false,
    minInvestment: 150,
    riskLevel: 'soberano',
    highlight: 'Investimento mais seguro do Brasil (garantia do Governo)',
    pros: [
      'Risco soberano (o menor risco de crédito do país)',
      'Isento de taxa da B3 até R$ 10.000 investidos',
      'Sem carência — resgate em 1 dia útil (D+1)',
    ],
    cons: [
      'Resgate em D+1 (não cai no fim de semana/feriado)',
      'Taxa B3 de 0,20% a.a. sobre o valor que exceder R$ 10 mil',
    ],
    bestFor: 'Base sólida da reserva de emergência para quem prioriza segurança máxima.',
  },
  {
    id: 'cdb_daycoval_104',
    name: 'CDB Liquidez Diária ~104% CDI',
    institution: 'Banco Daycoval / PagBank',
    category: 'liquidez_imediata',
    liquidity: 'imediata_d0',
    lockupDays: 0,
    cdiPercent: 104,
    isTaxFree: false,
    fgcCovered: true,
    minInvestment: 1000,
    riskLevel: 'baixo',
    highlight: 'Ótima opção para diversificar bancos com liquidez D+0',
    pros: [
      'Instituição tradicional de médio porte com bom rating',
      'Liquidez diária D+0 e cobertura FGC',
      'Rendimento consistentemente acima de 100% CDI',
    ],
    cons: [
      'IR regressivo e IOF nos primeiros 30 dias',
      'Aplicação mínima de R$ 1.000',
    ],
    bestFor: 'Diversificar a reserva de emergência entre mais de um banco.',
  },
  {
    id: 'lci_lca_90',
    name: 'LCI / LCA Pós-fixada 90% CDI',
    institution: 'Bancos médios / corretoras',
    category: 'curto_prazo_6m',
    liquidity: 'curto_6m',
    lockupDays: 180,
    cdiPercent: 90,
    isTaxFree: false,
    fixedIrRate: 0.05, // Lei 15.588/2026: 5% de IR para LCI/LCA emitidas a partir de 01/01/2027
    exemptIof: true,
    fgcCovered: true,
    minInvestment: 500,
    riskLevel: 'baixo',
    highlight: 'IR fixo de só 5% — ainda vence CDBs de liquidez diária após 6 meses',
    pros: [
      'IR fixo de 5% (Lei 15.588/2026, para títulos emitidos a partir de 2027) e sem IOF',
      '90% CDI com 5% de IR equivale a ~107% CDI em CDB no prazo de 6–12 meses',
      'Garantia do FGC até R$ 250 mil',
    ],
    cons: [
      'Prazo mínimo de 6 meses por regra do CMN (dinheiro fica travado nesse período)',
      'Títulos emitidos até 31/12/2026 seguem isentos de IR até o vencimento',
      'No C6, as LCIs exigem mais (mínimo de R$ 5 mil e 1 a 3 anos); compare em outros bancos',
      'NÃO serve para reserva de emergência imediata',
    ],
    bestFor: 'Dinheiro que você tem certeza que não vai mexer pelos próximos 6 a 12 meses (viagem, troca de celular/carro).',
  },
  {
    id: 'etf_lfts11',
    name: 'ETF LFTS11 (Tesouro Selic em Bolsa)',
    institution: 'B3 / Corretoras',
    category: 'curtissimo_prazo',
    liquidity: 'd1',
    lockupDays: 0,
    cdiPercent: 99.3, // ~Selic - 0.19% adm
    isTaxFree: false,
    fixedIrRate: 0.25,
    exemptIof: true,
    fgcCovered: false,
    minInvestment: 130,
    riskLevel: 'soberano',
    highlight: 'ZERO IOF — vantajoso só para dinheiro que fica menos de 30 dias',
    pros: [
      'Não tem IOF (ideal para estacionar dinheiro por 5 a 25 dias)',
      'Sem come-cotas e lastreado em títulos públicos Selic',
    ],
    cons: [
      'IR fixo de 25% (perde para CDB/Tesouro Direto acima de 30 dias)',
      'Precisa declarar venda em bolsa e pagar DARF se tiver lucro (ou retenção na fonte)',
    ],
    bestFor: 'Apenas para giro curtíssimo (< 30 dias) onde o IOF comeria o rendimento do CDB.',
  },
  {
    id: 'poupanca',
    name: 'Poupança (Referência)',
    institution: 'Bancos Tradicionais',
    category: 'referencia',
    liquidity: 'imediata_d0',
    lockupDays: 0,
    poupancaRule: true, // taxa calculada pela regra da poupança a partir da Selic
    isTaxFree: true,
    fgcCovered: true,
    minInvestment: 1,
    riskLevel: 'baixo',
    highlight: 'Referência — rende muito menos que qualquer CDB 100% CDI',
    pros: ['Isenta de IR e liquidez imediata'],
    cons: [
      'Só rende no dia do "aniversário" (se sacar antes perde o rendimento do mês)',
      'Rende ~30% a 40% menos que um CDB de liquidez diária',
    ],
    bestFor: 'Apenas referência comparativa para mostrar quanto você ganha saindo dela.',
  },
];

export interface SimulationResult {
  option: InvestmentOption;
  grossAmount: number;
  grossProfit: number;
  iofPaid: number;
  irPaid: number;
  b3FeePaid: number;
  netProfit: number;
  netAmount: number;
  effectiveAnnualNetRate: number;
  isLockedForHorizon: boolean;
}

export function simulateInvestment(
  option: InvestmentOption,
  principal: number,
  days: number,
  rates: MarketRates,
  todayIso: string = localTodayIso()
): SimulationResult {
  const safePrincipal = Math.max(principal, 0);
  const safeDays = Math.max(days, 1);
  const years = safeDays / 365;

  let annualGrossRate = 0;
  if (option.poupancaRule) {
    annualGrossRate = poupancaAnnualRate(rates.selic) / 100;
  } else if (option.fixedAnnualRate !== undefined) {
    annualGrossRate = option.fixedAnnualRate / 100;
  } else if (option.cdiPercent !== undefined) {
    annualGrossRate = (rates.cdi * (option.cdiPercent / 100)) / 100;
  }

  const grossAmount = safePrincipal * Math.pow(1 + annualGrossRate, years);
  const grossProfit = Math.max(grossAmount - safePrincipal, 0);

  let iofPaid = 0;
  if (!option.isTaxFree && !option.exemptIof && safeDays < 30) {
    iofPaid = grossProfit * getIofRateByDays(safeDays);
  }

  const profitAfterIof = Math.max(grossProfit - iofPaid, 0);

  let irPaid = 0;
  if (!option.isTaxFree) {
    const irRate =
      option.id === 'lci_lca_90'
        ? lciLcaIrRate(todayIso)
        : (option.fixedIrRate ?? getIrRateByDays(safeDays));
    irPaid = profitAfterIof * irRate;
  }

  let b3FeePaid = 0;
  if (option.b3FeeOver10k && safePrincipal > 10000) {
    b3FeePaid = (safePrincipal - 10000) * 0.002 * years;
  }

  const netProfit = Math.max(grossProfit - iofPaid - irPaid - b3FeePaid, 0);
  const netAmount = safePrincipal + netProfit;
  const effectiveAnnualNetRate =
    safePrincipal > 0 ? (Math.pow(netAmount / safePrincipal, 1 / years) - 1) * 100 : 0;

  return {
    option,
    grossAmount,
    grossProfit,
    iofPaid,
    irPaid,
    b3FeePaid,
    netProfit,
    netAmount,
    effectiveAnnualNetRate,
    isLockedForHorizon: option.lockupDays > safeDays,
  };
}

export interface PortfolioYieldEstimate {
  cdiPercent: number | null;
  daysElapsed: number;
  accruedNet: number;
  estimatedCurrentValue: number;
  totalNetGain: number;
  estimatedMonthlyNet: number;
}

export function parseCdiPercentage(
  inv: Pick<InvestmentItem, 'cdiPercentage' | 'rateLabel' | 'type'>
): number | null {
  if (inv.type === 'poupanca') return null;
  if (typeof inv.cdiPercentage === 'number' && Number.isFinite(inv.cdiPercentage) && inv.cdiPercentage > 0) {
    return inv.cdiPercentage;
  }
  const match = (inv.rateLabel || '').replace(',', '.').match(/(\d+(?:\.\d+)?)/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 100;
}

// ---- Dias úteis (o CDI rende só em dia útil: fator diário = (1 + CDI)^(1/252)) ----
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const holidayCache = new Map<number, Set<string>>();

// Feriados nacionais que fecham o mercado (calendário ANBIMA)
export function nationalHolidays(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const fixed = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];
  const set = new Set(fixed.map((md) => `${year}-${md}`));
  const easter = easterSunday(year).getTime();
  const day = 24 * 60 * 60 * 1000;
  for (const offset of [-48, -47, -2, 60]) {
    // Carnaval (seg e ter), Sexta-feira Santa, Corpus Christi
    set.add(new Date(easter + offset * day).toISOString().slice(0, 10));
  }
  holidayCache.set(year, set);
  return set;
}

export function isBusinessDay(iso: string): boolean {
  const d = new Date(`${iso}T12:00:00Z`);
  const wd = d.getUTCDay();
  if (wd === 0 || wd === 6) return false;
  return !nationalHolidays(d.getUTCFullYear()).has(iso);
}

/** Dias úteis em [start, end): o rendimento de cada dia útil aparece no dia seguinte. */
export function businessDaysBetween(startIso: string, endIso: string): number {
  if (endIso <= startIso) return 0;
  let count = 0;
  const day = 24 * 60 * 60 * 1000;
  let t = new Date(`${startIso}T12:00:00Z`).getTime();
  const end = new Date(`${endIso}T12:00:00Z`).getTime();
  let guard = 0;
  while (t < end && guard < 4000) {
    if (isBusinessDay(new Date(t).toISOString().slice(0, 10))) count += 1;
    t += day;
    guard += 1;
  }
  return count;
}

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function calendarDaysBetween(startIso: string, endIso: string): number {
  const ms =
    new Date(`${endIso}T12:00:00Z`).getTime() - new Date(`${startIso}T12:00:00Z`).getTime();
  return Math.max(0, Math.round(ms / (24 * 60 * 60 * 1000)));
}

/**
 * Valor líquido estimado hoje = último saldo líquido conferido com o banco (currentValue, em startDate)
 * + rendimento bruto dos dias úteis desde então, descontado o IR pela idade média das aplicações
 * (appliedAt) e o IOF se a aplicação tiver menos de 30 dias.
 */
export function estimatePortfolioYield(
  inv: InvestmentItem,
  rates: MarketRates
): PortfolioYieldEstimate {
  const cdiPercent = parseCdiPercentage(inv);
  const isPoupanca = inv.type === 'poupanca';
  const isTaxFreeEffective = inv.isTaxFree || isPoupanca;
  const annualGrossRate = isPoupanca
    ? poupancaAnnualRate(rates.selic) / 100
    : (rates.cdi * ((cdiPercent ?? 100) / 100)) / 100;

  const today = localTodayIso();
  const hasStart = Boolean(inv.startDate && /^\d{4}-\d{2}-\d{2}$/.test(inv.startDate));
  const daysElapsed = hasStart ? calendarDaysBetween(inv.startDate, today) : 0;
  const busDays = hasStart ? businessDaysBetween(inv.startDate, today) : 0;
  const appliedIso =
    inv.appliedAt && /^\d{4}-\d{2}-\d{2}$/.test(inv.appliedAt) ? inv.appliedAt : inv.startDate;
  const ageDays = appliedIso ? calendarDaysBetween(appliedIso, today) : daysElapsed;

  // LCI/LCA tem alíquota própria e não paga IOF
  const isLci = inv.type === 'lci_lca';
  const irRateFor = (age: number) =>
    isTaxFreeEffective ? 0 : isLci ? lciLcaIrRate(appliedIso || today) : getIrRateByDays(age);

  let accruedNet = 0;
  if (inv.currentValue > 0 && annualGrossRate > 0) {
    // Poupança rende por mês corrido; o resto por dia útil
    const grossAccrued = isPoupanca
      ? inv.currentValue * (Math.pow(1 + annualGrossRate, daysElapsed / 365) - 1)
      : inv.currentValue * (Math.pow(1 + annualGrossRate, busDays / 252) - 1);
    const iof =
      !isTaxFreeEffective && !isLci && ageDays < 30 ? grossAccrued * getIofRateByDays(ageDays) : 0;
    const afterIof = Math.max(grossAccrued - iof, 0);
    const ir = afterIof * irRateFor(Math.max(ageDays, 1));
    accruedNet = Number(Math.max(afterIof - ir, 0).toFixed(2));
  }

  const estimatedCurrentValue = Number((inv.currentValue + accruedNet).toFixed(2));
  const totalNetGain = Number((estimatedCurrentValue - inv.amountInvested).toFixed(2));

  let estimatedMonthlyNet = 0;
  if (estimatedCurrentValue > 0 && annualGrossRate > 0) {
    const grossMonth = isPoupanca
      ? estimatedCurrentValue * (Math.pow(1 + annualGrossRate, 1 / 12) - 1)
      : estimatedCurrentValue * (Math.pow(1 + annualGrossRate, 21 / 252) - 1);
    const irRateMonth = irRateFor(Math.max(ageDays + 30, 30));
    estimatedMonthlyNet = Number(Math.max(grossMonth * (1 - irRateMonth), 0).toFixed(2));
  }

  return {
    cdiPercent,
    daysElapsed,
    accruedNet,
    estimatedCurrentValue,
    totalNetGain,
    estimatedMonthlyNet,
  };
}

export interface PersonalizedRecommendation {
  step: number;
  title: string;
  subtitle: string;
  suggestedOptionId: string;
  targetAmount: number;
  currentProgress: number;
  status: 'prioridade' | 'em_andamento' | 'concluido';
  rationale: string;
}

export function buildPersonalizedPlan(
  monthlyMandatoryExpenses: number,
  investments: InvestmentItem[],
  typicalMonthlySurplus: number
): {
  emergencyTarget: number;
  baseMonthlyMandatory: number;
  currentLiquidReserve: number;
  excludedNames: string[];
  recommendations: PersonalizedRecommendation[];
} {
  // Média das obrigatórias dos próximos meses (calculada no FinanceApp); 2000 só se não houver dados
  const baseMandatory = monthlyMandatoryExpenses > 0 ? monthlyMandatoryExpenses : 2000;
  const emergencyTarget = Math.round(baseMandatory * 6); // 6 meses de contas obrigatórias

  // Cofrinhos (metas com destino, ex: TV) e CDBs que garantem limite de cartão não são reserva:
  // o primeiro tem outro destino e o segundo pode estar travado segurando compras no cartão.
  const isGoal = (i: InvestmentItem) => (i.targetAmount ?? 0) > 0 || (i.monthlyGoal ?? 0) > 0;
  const isCardCollateral = (i: InvestmentItem) => /limite\s+garantido/i.test(i.name);
  const reserveInvestments = investments.filter((i) => !isGoal(i) && !isCardCollateral(i));
  const excludedNames = investments.filter(isCardCollateral).map((i) => i.name);

  const currentLiquidReserve = reserveInvestments
    .filter((i) => i.liquidity === 'imediata_d0' || i.liquidity === 'd1')
    .reduce((sum, i) => sum + i.currentValue, 0);

  const shortTermTotal = reserveInvestments
    .filter((i) => i.liquidity === 'curto_6m' || i.liquidity === 'medio_12m')
    .reduce((sum, i) => sum + i.currentValue, 0);

  const longTermTotal = reserveInvestments
    .filter((i) => i.liquidity === 'longo')
    .reduce((sum, i) => sum + i.currentValue, 0);

  const c6QuickCashTarget = Math.max(Math.round(baseMandatory), 1000);
  const reserveReached = currentLiquidReserve >= emergencyTarget;
  const excessLiquid = Math.max(0, currentLiquidReserve - emergencyTarget);
  const step3Target = Math.max(Math.round(Math.max(typicalMonthlySurplus, 0) * 12), 3000);
  const brl = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

  const recommendations: PersonalizedRecommendation[] = [
    {
      step: 1,
      title: 'Caixa Rápido (1 mês de contas)',
      subtitle: 'CDB Liquidez Diária C6 (D+0)',
      suggestedOptionId: 'cdb_c6_1015',
      targetAmount: c6QuickCashTarget,
      currentProgress: Number(currentLiquidReserve.toFixed(2)),
      status: currentLiquidReserve >= c6QuickCashTarget ? 'concluido' : 'prioridade',
      rationale:
        'Um mês das suas contas obrigatórias rendendo todo dia, com resgate na hora para qualquer imprevisto.',
    },
    {
      step: 2,
      title: 'Reserva de Emergência (6 meses)',
      subtitle: 'CDB Liquidez Diária (≥100% CDI) ou Tesouro Selic',
      suggestedOptionId: 'cdb_c6_1015',
      targetAmount: emergencyTarget,
      // Mostra o valor real da reserva (a barra já para em 100% na tela)
      currentProgress: Number(currentLiquidReserve.toFixed(2)),
      status: reserveReached
        ? 'concluido'
        : currentLiquidReserve >= c6QuickCashTarget
          ? 'prioridade'
          : 'em_andamento',
      rationale: reserveReached
        ? 'Reserva completa: 6 meses de contas obrigatórias com resgate imediato.'
        : `Faltam ${brl(emergencyTarget - currentLiquidReserve)} para cobrir 6 meses de contas obrigatórias. Pode ficar no mesmo CDB do C6: a diferença para outros bancos é de poucos reais por ano.`,
    },
    {
      step: 3,
      title: 'Turbine o que sobra (dinheiro que pode esperar 6+ meses)',
      subtitle: 'LCI / LCA ~90% CDI — IR de 5% (prazo mínimo 6m)',
      suggestedOptionId: 'lci_lca_90',
      targetAmount: step3Target,
      currentProgress: shortTermTotal,
      status: reserveReached ? 'prioridade' : 'em_andamento',
      rationale: !reserveReached
        ? 'Só depois da reserva completa. Meta: o que você consegue guardar em 12 meses.'
        : excessLiquid >= 500
          ? `Você tem ${brl(excessLiquid)} acima da reserva em liquidez diária, que pode ir para LCI/LCA se não for precisar dele por 6 meses.`
          : 'Reserva completa: a partir de agora, o que sobrar por mês pode ir para LCI/LCA se puder esperar 6 meses.',
    },
    {
      step: 4,
      title: 'Longo prazo: aposentadoria e futuro da família',
      subtitle: 'Tesouro IPCA+ (inflação + juro real) — levar até o vencimento',
      suggestedOptionId: 'tesouro_ipca',
      targetAmount: Math.round(baseMandatory * 12),
      currentProgress: Number(longTermTotal.toFixed(2)),
      status:
        reserveReached && shortTermTotal >= step3Target
          ? longTermTotal >= baseMandatory * 12
            ? 'concluido'
            : 'prioridade'
          : 'em_andamento',
      rationale:
        reserveReached && shortTermTotal >= step3Target
          ? 'Dinheiro para daqui a 5+ anos. O Tesouro IPCA+ protege da inflação, mas o preço oscila: vender antes do vencimento pode dar prejuízo.'
          : 'Só depois dos passos 2 e 3. Meta inicial: 1 ano de contas investido para o longo prazo.',
    },
  ];

  return {
    emergencyTarget,
    baseMonthlyMandatory: baseMandatory,
    currentLiquidReserve,
    excludedNames,
    recommendations,
  };
}
