import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json();
  const incomingTxs = Array.isArray(body.transactions) ? body.transactions : [];
  const incomingRecurring = body.recurringBill || null;

  let createdRecurring = null;
  if (incomingRecurring) {
    const rawStartMonth =
      typeof incomingRecurring.startMonth === 'string' &&
      /^\d{4}-\d{2}$/.test(incomingRecurring.startMonth.trim())
        ? incomingRecurring.startMonth.trim()
        : null;
    const rawEndMonth =
      typeof incomingRecurring.endMonth === 'string' &&
      /^\d{4}-\d{2}$/.test(incomingRecurring.endMonth.trim())
        ? incomingRecurring.endMonth.trim()
        : null;
    createdRecurring = await prisma.recurringBill.create({
      data: {
        userId: session.userId,
        title: String(incomingRecurring.title || 'Conta Recorrente'),
        amount: Number(incomingRecurring.amount || 0),
        kind: String(incomingRecurring.kind || 'expense'),
        category: String(incomingRecurring.category || 'contas'),
        dayOfMonth: Number(incomingRecurring.dayOfMonth || 10),
        startMonth: rawStartMonth,
        endMonth: rawEndMonth,
        isMandatory: Boolean(incomingRecurring.isMandatory ?? true),
        active: true,
      },
    });
  }

  const createdTxs = [];
  for (const tx of incomingTxs) {
    const created = await prisma.transaction.create({
      data: {
        userId: session.userId,
        title: String(tx.title || 'Lançamento'),
        amount: Number(tx.amount || 0),
        kind: String(tx.kind || 'expense'),
        category: String(tx.category || 'outros'),
        date: String(tx.date),
        monthKey: String(tx.monthKey || String(tx.date).slice(0, 7)),
        frequency: String(tx.frequency || 'daily'),
        isMandatory: Boolean(tx.isMandatory),
        isPaid: Boolean(tx.isPaid),
        recurringRuleId: createdRecurring?.id ?? (tx.recurringRuleId || null),
        installmentCurrent: tx.installmentCurrent ? Number(tx.installmentCurrent) : null,
        installmentTotal: tx.installmentTotal ? Number(tx.installmentTotal) : null,
        notes: tx.notes ? String(tx.notes) : null,
        source: String(tx.source || 'manual'),
      },
    });
    createdTxs.push(created);
  }

  return NextResponse.json({
    transactions: createdTxs,
    recurringBill: createdRecurring,
  });
}
