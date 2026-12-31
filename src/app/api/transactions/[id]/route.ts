import { NextResponse } from 'next/server';
import { isUniqueViolation } from '@/lib/apiInput';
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

  const update = prisma.transaction.update({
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
      ...(typeof body.needsReview === 'boolean' ? { needsReview: body.needsReview } : {}),
      // Escolher a categoria resolve a pendência "a classificar"
      ...(typeof body.category === 'string' && body.needsReview === undefined ? { needsReview: false } : {}),
    },
  });

  try {
    return NextResponse.json(await update);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: 'Esta conta já tem um lançamento nesse mês.', code: 'already_exists' },
        { status: 409 }
      );
    }
    throw error;
  }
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
  // Movimento que veio do banco: lembra que foi apagado para a sincronização não trazer de novo
  const existing = await prisma.transaction.findFirst({ where: { id, userId: session.userId }, select: { bankTxId: true } });
  if (existing?.bankTxId) {
    await prisma.user.update({ where: { id: session.userId }, data: { bankIgnoredIds: { push: existing.bankTxId } } });
  }
  await prisma.transaction.deleteMany({
    where: { id, userId: session.userId },
  });

  return NextResponse.json({ ok: true });
}
