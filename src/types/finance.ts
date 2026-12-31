export type TransactionKind = 'expense' | 'income';

export type ExpenseFrequency = 'daily' | 'monthly' | 'recurring' | 'installment';

export type ExpenseCategory =
  | 'moradia'
  | 'cartao'
  | 'contas'
  | 'alimentacao'
  | 'transporte'
  | 'assinaturas'
  | 'saude'
  | 'lazer'
  | 'educacao'
  | 'outros'
  | 'salario'
  | 'renda_extra'
  | 'investimento'; // transferência conta ↔ investimento (não é gasto nem renda)

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  kind: TransactionKind;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  frequency: ExpenseFrequency;
  isMandatory: boolean; // Obrigatório (conta, fatura, mensalidade)
  isPaid: boolean;
  recurringRuleId?: string;
  installmentCurrent?: number;
  installmentTotal?: number;
  notes?: string;
  source?: 'manual' | 'c6_csv' | 'pluggy';
  bankTxId?: string | null;
  needsReview?: boolean;
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  kind: TransactionKind;
  category: ExpenseCategory;
  dayOfMonth: number; // 1..31
  startMonth?: string | null; // YYYY-MM
  endMonth?: string | null; // YYYY-MM
  isMandatory: boolean;
  active: boolean;
  notes?: string;
}

export type InvestmentType =
  | 'cdb_liquidez'
  | 'tesouro_selic'
  | 'lci_lca'
  | 'conta_remunerada'
  | 'etf_rf'
  | 'poupanca'
  | 'outro';

export type LiquidityTier = 'imediata_d0' | 'd1' | 'curto_6m' | 'medio_12m' | 'longo';

export interface InvestmentItem {
  id: string;
  name: string;
  institution: string; // ex: C6 Bank, Sofisa, Tesouro Direto
  type: InvestmentType;
  amountInvested: number;
  currentValue: number;
  rateLabel: string; // ex: "102% CDI", "90% CDI isento"
  cdiPercentage?: number; // e.g. 102
  isTaxFree: boolean;
  liquidity: LiquidityTier;
  startDate: string; // YYYY-MM-DD — data do último saldo conferido (base do rendimento estimado)
  appliedAt?: string | null; // YYYY-MM-DD — data média das aplicações (faixa do IR)
  maturityDate?: string; // YYYY-MM-DD
  targetAmount?: number | null; // Meta do cofrinho (ex: TV R$ 3.000)
  monthlyGoal?: number | null; // Quanto pretende guardar por mês (opcional)
  notes?: string;
}

export interface MarketRates {
  selic: number; // % a.a.
  cdi: number; // % a.a.
  ipca12m: number; // % a.a.
  updatedAt: string;
  source: 'bcb_live' | 'fallback';
}

export interface BankSyncConfig {
  bankName: string;
  mode: 'manual' | 'pluggy_ready';
  pluggyClientId?: string;
  pluggyItemId?: string;
  lastSyncAt?: string;
}

export interface BankCardSnapshot {
  used: number; // fatura em aberto (total usado do limite)
  limit: number;
  available: number;
  closedBill?: { dueDate: string; total: number } | null; // última fatura fechada ainda a vencer
  recent: { date: string; title: string; amount: number; category: string }[];
}

export interface BankSnapshot {
  accountBalance: number;
  cards: BankCardSnapshot[];
  investments: { name: string; type: string; net: number; gross: number; applied: number | null; rate: number | null }[];
  itemUpdatedAt?: string | null;
}

export interface BankState {
  configured: boolean;
  lastSyncAt: string | null;
  syncFrom: string | null;
  snapshot: BankSnapshot | null;
}

export interface FinanceState {
  accountName: string;
  initialBalance: number; // Saldo de abertura da conta no início de balanceMonth
  balanceMonth?: string | null; // YYYY-MM em que o saldo de abertura vale
  variableBudget?: number | null; // teto mensal de gastos do dia a dia
  lastBankCheckAt?: string | null; // ISO da última conferência com o banco
  monthlyBudgetAlertPercent: number;
  transactions: Transaction[];
  recurringBills: RecurringBill[];
  investments: InvestmentItem[];
  bankSync: BankSyncConfig;
  bank?: BankState | null;
  updatedAt: string;
}

export type ActiveTab = 'home' | 'movements' | 'investments' | 'settings';
