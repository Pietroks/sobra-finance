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

  const existing = await prisma.transaction.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Lançamento não encontrado' }, { status: 404 });
  }

  const updated = await prisma.transaction.update({
    where: { id },
    data: {
      ...(typeof body.isPaid === 'boolean' ? { isPaid: body.isPaid } : {}),
      ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
      ...(typeof body.amount === 'number' && Number.isFinite(body.amount)
        ? { amount: body.amount }
        : {}),
      ...(typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? { date: body.date, monthKey: body.date.slice(0, 7) }
        : {}),
      ...(typeof body.category === 'string' ? { category: body.category } : {}),
      ...(typeof body.isMandatory === 'boolean' ? { isMandatory: body.isMandatory } : {}),
    },
  });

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
  await prisma.transaction.deleteMany({
    where: { id, userId: session.userId },
  });

  return NextResponse.json({ ok: true });
}
