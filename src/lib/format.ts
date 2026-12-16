import { ExpenseCategory, LiquidityTier } from '../types/finance';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0);
}

export function formatPercent(value: number, digits = 2): string {
  return `${value.toFixed(digits).replace('.', ',')}%`;
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  const label = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return getMonthKey(d);
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}`;
}

export const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; color: string; bg: string }
> = {
  moradia: { label: 'Moradia / Aluguel', color: 'text-amber-300', bg: 'bg-amber-500/15' },
  cartao: { label: 'Fatura Cartão C6', color: 'text-rose-300', bg: 'bg-rose-500/15' },
  contas: { label: 'Contas (Luz/Água/Net)', color: 'text-orange-300', bg: 'bg-orange-500/15' },
  assinaturas: { label: 'Mensalidades / Assinaturas', color: 'text-purple-300', bg: 'bg-purple-500/15' },
  alimentacao: { label: 'Alimentação', color: 'text-emerald-300', bg: 'bg-emerald-500/15' },
  transporte: { label: 'Transporte', color: 'text-sky-300', bg: 'bg-sky-500/15' },
  saude: { label: 'Saúde', color: 'text-pink-300', bg: 'bg-pink-500/15' },
  lazer: { label: 'Lazer', color: 'text-indigo-300', bg: 'bg-indigo-500/15' },
  educacao: { label: 'Educação', color: 'text-cyan-300', bg: 'bg-cyan-500/15' },
  outros: { label: 'Outros', color: 'text-slate-300', bg: 'bg-slate-500/15' },
  salario: { label: 'Salário / Entrada Fixa', color: 'text-emerald-300', bg: 'bg-emerald-500/15' },
  renda_extra: { label: 'Renda Extra / Pix', color: 'text-teal-300', bg: 'bg-teal-500/15' },
};

export const LIQUIDITY_LABELS: Record<LiquidityTier, { label: string; short: string; tone: string }> = {
  imediata_d0: { label: 'Liquidez Imediata (D+0)', short: 'D+0', tone: 'text-emerald-300 bg-emerald-500/15' },
  d1: { label: 'Resgate em 1 dia útil (D+1)', short: 'D+1', tone: 'text-teal-300 bg-teal-500/15' },
  curto_6m: { label: 'Curto Prazo (Carência 6m)', short: '6 meses', tone: 'text-sky-300 bg-sky-500/15' },
  medio_12m: { label: 'Médio Prazo (12 meses)', short: '12 meses', tone: 'text-amber-300 bg-amber-500/15' },
  longo: { label: 'Longo Prazo (+2 anos)', short: '+2 anos', tone: 'text-rose-300 bg-rose-500/15' },
};

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
