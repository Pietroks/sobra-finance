import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json();
  const monthKey = String(body.monthKey || '');
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    return NextResponse.json({ error: 'monthKey inválido' }, { status: 400 });
  }

  const [bills, existingTxs] = await Promise.all([
    prisma.recurringBill.findMany({ where: { userId: session.userId, active: true } }),
    prisma.transaction.findMany({ where: { userId: session.userId, monthKey } }),
  ]);

  const existingRuleIds = new Set(
    existingTxs.map((t) => t.recurringRuleId).filter((id): id is string => Boolean(id))
  );

  const created = [];
  for (const bill of bills) {
    if (existingRuleIds.has(bill.id)) continue;
    const dayStr = String(Math.min(bill.dayOfMonth, 28)).padStart(2, '0');
    const tx = await prisma.transaction.create({
      data: {
        userId: session.userId,
        title: bill.title,
        amount: bill.amount,
        kind: bill.kind,
        category: bill.category,
        date: `${monthKey}-${dayStr}`,
        monthKey,
        frequency: 'recurring',
        isMandatory: bill.isMandatory,
        isPaid: false,
        recurringRuleId: bill.id,
        source: 'manual',
      },
    });
    created.push(tx);
  }

  return NextResponse.json({ transactions: created });
}
