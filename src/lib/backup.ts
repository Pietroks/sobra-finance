export interface BackupData {
  accountName: string;
  initialBalance: number;
  balanceMonth: string | null;
  recurringBills: {
    id: string;
    title: string;
    amount: number;
    kind: string;
    category: string;
    dayOfMonth: number;
    startMonth: string | null;
    endMonth: string | null;
    isMandatory: boolean;
    active: boolean;
    notes: string | null;
  }[];
  transactions: {
    title: string;
    amount: number;
    kind: string;
    category: string;
    date: string;
    monthKey: string;
    frequency: string;
    isMandatory: boolean;
    isPaid: boolean;
    recurringRuleId: string | null;
    installmentCurrent: number | null;
    installmentTotal: number | null;
    notes: string | null;
    source: string;
  }[];
  investments: {
    id: string;
    name: string;
    institution: string;
    type: string;
    amountInvested: number;
    currentValue: number;
    rateLabel: string;
    cdiPercentage: number | null;
    isTaxFree: boolean;
    liquidity: string;
    startDate: string;
    appliedAt: string | null;
    maturityDate: string | null;
    targetAmount: number | null;
    monthlyGoal: number | null;
    notes: string | null;
  }[];
}

type Raw = Record<string, unknown>;
const MAX_ITEMS = 20000;
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v : fallback);
const optStr = (v: unknown) => (typeof v === 'string' && v ? v : null);
const optNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const month = (v: unknown) =>
  typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : null;
const day = (v: unknown) =>
  typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(v) ? v : null;

/**
 * Valida o JSON exportado pelo Sobra. Gera ids novos (os antigos podem existir em outra conta) e
 * refaz as ligações entre contas fixas, lançamentos e cofrinhos. Lança erro em vez de restaurar
 * pela metade.
 */
export function parseBackup(input: unknown, newId: () => string): BackupData {
  if (!isRaw(input)) throw new Error('Este arquivo não é uma cópia do Sobra.');
  const { transactions, recurringBills, investments } = input;
  if (!Array.isArray(transactions) || !Array.isArray(recurringBills) || !Array.isArray(investments)) {
    throw new Error('Este arquivo não é uma cópia do Sobra.');
  }
  if (transactions.length + recurringBills.length + investments.length > MAX_ITEMS) {
    throw new Error('Este arquivo tem lançamentos demais.');
  }
  const money = (v: unknown, where: string) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Valor inválido em ${where}.`);
    return v;
  };
  const object = (v: unknown, where: string): Raw => {
    if (!isRaw(v)) throw new Error(`Item inválido em ${where}.`);
    return v;
  };

  const billIds = new Map<string, string>();
  const bills = recurringBills.map((v) => {
    const b = object(v, 'contas fixas');
    const id = newId();
    if (typeof b.id === 'string') billIds.set(b.id, id);
    return {
      id,
      title: str(b.title, 'Conta fixa'),
      amount: money(b.amount, 'contas fixas'),
      kind: b.kind === 'income' ? 'income' : 'expense',
      category: str(b.category, 'contas'),
      dayOfMonth: Math.min(31, Math.max(1, Math.round(optNum(b.dayOfMonth) ?? 10))),
      startMonth: month(b.startMonth),
      endMonth: month(b.endMonth),
      isMandatory: b.isMandatory !== false,
      active: b.active !== false,
      notes: optStr(b.notes),
    };
  });

  const investmentIds = new Map<string, string>();
  const invs = investments.map((v) => {
    const i = object(v, 'investimentos');
    const id = newId();
    if (typeof i.id === 'string') investmentIds.set(i.id, id);
    const startDate = day(i.startDate);
    if (!startDate) throw new Error('Data inválida em investimentos.');
    return {
      id,
      name: str(i.name, 'Investimento'),
      institution: str(i.institution, 'Banco'),
      type: str(i.type, 'outro'),
      amountInvested: money(i.amountInvested, 'investimentos'),
      currentValue: money(i.currentValue, 'investimentos'),
      rateLabel: str(i.rateLabel, '100% CDI'),
      cdiPercentage: optNum(i.cdiPercentage),
      isTaxFree: i.isTaxFree === true,
      liquidity: str(i.liquidity, 'imediata_d0'),
      startDate,
      appliedAt: day(i.appliedAt),
      maturityDate: day(i.maturityDate),
      targetAmount: optNum(i.targetAmount),
      monthlyGoal: optNum(i.monthlyGoal),
      notes: optStr(i.notes),
    };
  });

  const usedRules = new Set<string>();
  const txs = transactions.map((v) => {
    const t = object(v, 'lançamentos');
    const date = day(t.date);
    if (!date) throw new Error('Data inválida em lançamentos.');
    const monthKey = date.slice(0, 7);
    // Uma conta fixa só pode ter um lançamento por mês; o repetido fica como lançamento avulso
    let ruleId = typeof t.recurringRuleId === 'string' ? (billIds.get(t.recurringRuleId) ?? null) : null;
    if (ruleId) {
      const key = `${ruleId}|${monthKey}`;
      if (usedRules.has(key)) ruleId = null;
      else usedRules.add(key);
    }
    let notes = optStr(t.notes);
    if (notes?.startsWith('cofrinho:')) {
      const target = investmentIds.get(notes.slice('cofrinho:'.length));
      if (target) notes = `cofrinho:${target}`;
    }
    return {
      title: str(t.title, 'Lançamento'),
      amount: money(t.amount, 'lançamentos'),
      kind: t.kind === 'income' ? 'income' : 'expense',
      category: str(t.category, 'outros'),
      date,
      monthKey,
      frequency: str(t.frequency, 'daily'),
      isMandatory: t.isMandatory === true,
      isPaid: t.isPaid === true,
      recurringRuleId: ruleId,
      installmentCurrent: optNum(t.installmentCurrent),
      installmentTotal: optNum(t.installmentTotal),
      notes,
      source: str(t.source, 'manual'),
    };
  });

  return {
    accountName: str(input.accountName, 'Conta principal'),
    initialBalance: money(input.initialBalance, 'saldo inicial'),
    balanceMonth: month(input.balanceMonth),
    recurringBills: bills,
    transactions: txs,
    investments: invs,
  };
}
