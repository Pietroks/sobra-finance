import { Prisma } from '@prisma/client';

const RESTORE_ID = /^[a-z0-9]{20,40}$/;

/** Ao desfazer uma exclusão, o item volta com o mesmo id para manter as ligações entre registros. */
export function restoreId(body: { restoreId?: unknown }): { id?: string } {
  return typeof body.restoreId === 'string' && RESTORE_ID.test(body.restoreId)
    ? { id: body.restoreId }
    : {};
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

const monthOrNull = (v: unknown) =>
  typeof v === 'string' && /^\d{4}-\d{2}$/.test(v.trim()) ? v.trim() : null;
const isoDay = (v: unknown) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
const positiveOrNull = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

export class InputError extends Error {}

function money(v: unknown): number {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n < 0) throw new InputError('Valor inválido.');
  return n;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function billData(body: any, userId: string) {
  return {
    ...restoreId(body),
    userId,
    title: String(body.title || 'Conta Fixa'),
    amount: money(body.amount),
    kind: body.kind === 'income' ? 'income' : 'expense',
    category: String(body.category || 'contas'),
    dayOfMonth: Math.min(31, Math.max(1, Math.round(Number(body.dayOfMonth) || 10))),
    startMonth: monthOrNull(body.startMonth),
    endMonth: monthOrNull(body.endMonth),
    isMandatory: Boolean(body.isMandatory ?? true),
    active: body.active !== false,
    notes: body.notes ? String(body.notes) : null,
  };
}

export function transactionData(tx: any, userId: string, recurringRuleId: string | null) {
  const amount = Number(tx?.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new InputError('Valor inválido.');
  const date = isoDay(tx.date);
  if (!date) throw new InputError('Data inválida.');
  return {
    ...restoreId(tx),
    userId,
    title: String(tx.title || 'Lançamento'),
    amount,
    kind: tx.kind === 'income' ? 'income' : 'expense',
    category: String(tx.category || 'outros'),
    date,
    monthKey: date.slice(0, 7),
    frequency: String(tx.frequency || 'daily'),
    isMandatory: Boolean(tx.isMandatory),
    isPaid: Boolean(tx.isPaid),
    recurringRuleId,
    installmentCurrent: tx.installmentCurrent ? Number(tx.installmentCurrent) : null,
    installmentTotal: tx.installmentTotal ? Number(tx.installmentTotal) : null,
    notes: tx.notes ? String(tx.notes) : null,
    source: String(tx.source || 'manual'),
    // Ao desfazer a exclusão de um movimento do banco, ele volta ligado ao mesmo movimento
    ...(tx.restoreId && typeof tx.bankTxId === 'string' && tx.bankTxId ? { bankTxId: tx.bankTxId } : {}),
    needsReview: Boolean(tx.needsReview),
  };
}

export function investmentData(body: any, userId: string, todayIso: string) {
  const startDate = isoDay(body.startDate) ?? todayIso;
  return {
    ...restoreId(body),
    userId,
    name: String(body.name || 'Investimento'),
    institution: String(body.institution || 'C6 Bank'),
    type: String(body.type || 'cdb_liquidez'),
    amountInvested: money(body.amountInvested),
    currentValue: money(body.currentValue ?? body.amountInvested),
    rateLabel: String(body.rateLabel || '100% CDI'),
    cdiPercentage: body.cdiPercentage ? Number(body.cdiPercentage) : null,
    isTaxFree: Boolean(body.isTaxFree),
    liquidity: String(body.liquidity || 'imediata_d0'),
    startDate,
    appliedAt: isoDay(body.appliedAt) ?? startDate,
    maturityDate: body.maturityDate ? String(body.maturityDate) : null,
    targetAmount: positiveOrNull(body.targetAmount),
    monthlyGoal: positiveOrNull(body.monthlyGoal),
    notes: body.notes ? String(body.notes) : null,
    // Desfazer exclusão: volta ligado aos mesmos investimentos do banco
    ...(body.restoreId && Array.isArray(body.bankInvestmentIds)
      ? { bankInvestmentIds: body.bankInvestmentIds.filter((x: unknown) => typeof x === 'string').slice(0, 50) as string[] }
      : {}),
  };
}
