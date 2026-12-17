import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();

  const existing = await prisma.recurringBill.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });
  }

  const updated = await prisma.recurringBill.update({
    where: { id },
    data: {
      ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
      ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
      ...(typeof body.amount === 'number' && Number.isFinite(body.amount)
        ? { amount: body.amount }
        : {}),
      ...(typeof body.dayOfMonth === 'number' && Number.isFinite(body.dayOfMonth)
        ? { dayOfMonth: Math.min(31, Math.max(1, Math.round(body.dayOfMonth))) }
        : {}),
      ...(body.startMonth === null
        ? { startMonth: null }
        : typeof body.startMonth === 'string' && /^\d{4}-\d{2}$/.test(body.startMonth.trim())
          ? { startMonth: body.startMonth.trim() }
          : {}),
      ...(body.endMonth === null
        ? { endMonth: null }
        : typeof body.endMonth === 'string' && /^\d{4}-\d{2}$/.test(body.endMonth.trim())
          ? { endMonth: body.endMonth.trim() }
          : {}),
      ...(typeof body.category === 'string' ? { category: body.category } : {}),
    },
  });

  // Sincroniza lançamentos pendentes vinculados a esta conta fixa (preserva histórico já pago)
  const unpaidLinked = await prisma.transaction.findMany({
    where: {
      userId: session.userId,
      recurringRuleId: id,
      isPaid: false,
    },
  });

  const dayPadded = String(Math.min(updated.dayOfMonth, 28)).padStart(2, '0');
  const dayChanged =
    typeof body.dayOfMonth === 'number' && Number.isFinite(body.dayOfMonth);

  for (const tx of unpaidLinked) {
    const outOfRange =
      (updated.startMonth && tx.monthKey < updated.startMonth) ||
      (updated.endMonth && tx.monthKey > updated.endMonth);

    if (outOfRange) {
      await prisma.transaction.delete({ where: { id: tx.id } });
    } else {
      await prisma.transaction.update({
        where: { id: tx.id },
        data: {
          title: updated.title,
          amount: updated.amount,
          category: updated.category,
          ...(dayChanged ? { date: `${tx.monthKey}-${dayPadded}` } : {}),
        },
      });
    }
  }

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  await prisma.recurringBill.deleteMany({
    where: { id, userId: session.userId },
  });

  return NextResponse.json({ ok: true });
}
