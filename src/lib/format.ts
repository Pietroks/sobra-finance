import { ExpenseCategory, LiquidityTier } from '../types/finance';

export function formatBRL(value: number, hide = false): string {
  if (hide) return 'R$ •••••';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value || 0);
}

/**
 * Formata digitação estilo app de banco (centavos da direita para a esquerda):
 * "1" -> "0,01", "1250" -> "12,50", "125000" -> "1.250,00".
 */
export function formatCurrencyMask(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  const cents = Number(digits);
  if (!Number.isFinite(cents) || cents === 0) return '';
  return (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Converte um número (ex: 1250.5) para o formato da máscara ("1.250,50").
 */
export function numberToCurrencyMask(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '';
  return Math.abs(value).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Converte entradas brasileiras como "3.500,50", "3500,50", "3500.50" ou "R$ 1.200" em número.
 */
export function parseBRLInput(raw: string): number {
  const cleaned = String(raw || '')
    .replace(/[R$\s]/g, '')
    .trim();
  if (!cleaned) return NaN;
  // Se contém vírgula, assume formato pt-BR (ponto = milhar, vírgula = decimal)
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  // Se contém múltiplos pontos (ex: 1.200.000) ou 3 dígitos após o ponto (ex: 3.500), trata como milhar
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, ''));
  }
  return Number(cleaned);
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
  const shortMonth = new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
  })
    .format(date)
    .replace('.', '');
  const cap = shortMonth.charAt(0).toUpperCase() + shortMonth.slice(1);
  return `${cap} ${y}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return getMonthKey(d);
}

export function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(y, m || 1, 0)).getUTCDate();
}

/** Dia em que a conta vence neste mês: dia 31 vira 30 em abril e 28/29 em fevereiro. */
export function dueDayInMonth(dayOfMonth: number, monthKey: string): number {
  return Math.min(Math.max(1, dayOfMonth), daysInMonth(monthKey));
}

export function dueDateISO(dayOfMonth: number, monthKey: string): string {
  return `${monthKey}-${String(dueDayInMonth(dayOfMonth, monthKey)).padStart(2, '0')}`;
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}`;
}

export const CATEGORY_META: Record<ExpenseCategory, { label: string }> = {
  moradia: { label: 'Moradia / Aluguel' },
  cartao: { label: 'Fatura do cartão' },
  contas: { label: 'Contas (Luz/Água/Net)' },
  assinaturas: { label: 'Mensalidades / Assinaturas' },
  alimentacao: { label: 'Alimentação' },
  transporte: { label: 'Transporte' },
  saude: { label: 'Saúde' },
  lazer: { label: 'Lazer' },
  educacao: { label: 'Educação' },
  outros: { label: 'Outros' },
  salario: { label: 'Salário / Entrada Fixa' },
  renda_extra: { label: 'Renda Extra / Pix' },
  investimento: { label: 'Resgate/aporte de investimento' },
};

export const LIQUIDITY_LABELS: Record<LiquidityTier, { label: string; short: string }> = {
  imediata_d0: { label: 'Liquidez Imediata (D+0)', short: 'D+0' },
  d1: { label: 'Resgate em 1 dia útil (D+1)', short: 'D+1' },
  curto_6m: { label: 'Curto Prazo (Carência 6m)', short: '6 meses' },
  medio_12m: { label: 'Médio Prazo (12 meses)', short: '12 meses' },
  longo: { label: 'Longo Prazo (+2 anos)', short: '+2 anos' },
};

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
