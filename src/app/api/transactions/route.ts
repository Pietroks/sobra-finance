import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { billData, InputError, isUniqueViolation, transactionData } from '@/lib/apiInput';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const MAX_PER_REQUEST = 2000;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const { userId } = session;

  try {
    const body = await request.json();
    const incoming = Array.isArray(body.transactions) ? body.transactions : [];
    if (incoming.length > MAX_PER_REQUEST) {
      return NextResponse.json(
        { error: `Envie no máximo ${MAX_PER_REQUEST} lançamentos por vez.` },
        { status: 400 }
      );
    }

    // Só aceita ligação com contas fixas do próprio usuário
    const ruleIds: string[] = Array.from(
      new Set<string>(
        incoming
          .map((t: { recurringRuleId?: unknown }) => t?.recurringRuleId)
          .filter((id: unknown): id is string => typeof id === 'string' && id !== '')
      )
    );
    const owned = new Set<string>(
      ruleIds.length === 0
        ? []
        : (
            await prisma.recurringBill.findMany({
              where: { userId, id: { in: ruleIds } },
              select: { id: true },
            })
          ).map((b) => b.id)
    );

    // Valida tudo antes de gravar, e grava tudo junto: nunca fica pela metade
    const newBill = body.recurringBill
      ? { ...billData(body.recurringBill, userId), id: randomUUID().replace(/-/g, '') }
      : null;
    const rows = incoming.map((t: { recurringRuleId?: string }) =>
      transactionData(
        t,
        userId,
        newBill?.id ?? (t.recurringRuleId && owned.has(t.recurringRuleId) ? t.recurringRuleId : null)
      )
    );

    // Movimento do banco restaurado: sai da lista de ignorados
    const restoredBankIds = rows.map((r: { bankTxId?: string }) => r.bankTxId).filter(Boolean) as string[];
    if (restoredBankIds.length) {
      const u = await prisma.user.findUnique({ where: { id: userId }, select: { bankIgnoredIds: true } });
      await prisma.user.update({
        where: { id: userId },
        data: { bankIgnoredIds: (u?.bankIgnoredIds ?? []).filter((id) => !restoredBankIds.includes(id)) },
      });
    }

    const [transactions, bills] = await prisma.$transaction([
      prisma.transaction.createManyAndReturn({ data: rows }),
      prisma.recurringBill.createManyAndReturn({ data: newBill ? [newBill] : [] }),
    ]);

    return NextResponse.json({ transactions, recurringBill: bills[0] ?? null });
  } catch (error) {
    if (error instanceof InputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'Esta conta já foi lançada neste mês.', code: 'already_exists' },
        { status: 409 }
      );
    }
    throw error;
  }
}
