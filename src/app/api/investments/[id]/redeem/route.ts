import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** Resgate total: a entrada na conta e a saída da carteira acontecem juntas ou não acontecem. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const { userId } = session;
  const { id } = await context.params;
  const body = await request.json();
  const amount = Number(body.amount);
  const toAccount = body.toAccount === true;
  const date = String(body.date || '');
  if (!Number.isFinite(amount) || amount < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Valor ou data inválidos.' }, { status: 400 });
  }

  const inv = await prisma.investment.findFirst({ where: { id, userId } });
  if (!inv) {
    return NextResponse.json({ error: 'Investimento não encontrado' }, { status: 404 });
  }
  const remove = prisma.investment.delete({ where: { id: inv.id } });

  if (!toAccount || amount === 0) {
    await remove;
    return NextResponse.json({ movement: null });
  }

  const planned =
    typeof body.plannedId === 'string'
      ? await prisma.transaction.findFirst({
          where: {
            id: body.plannedId,
            userId,
            category: 'investimento',
            kind: 'income',
            isPaid: false,
          },
        })
      : null;

  const data = {
    title: `Resgate: ${inv.name}`,
    amount,
    date,
    monthKey: date.slice(0, 7),
    isPaid: true,
  };
  const [movement] = await prisma.$transaction([
    planned
      ? prisma.transaction.update({ where: { id: planned.id }, data })
      : prisma.transaction.create({
          data: {
            ...data,
            userId,
            kind: 'income',
            category: 'investimento',
            frequency: 'daily',
            isMandatory: false,
            notes: 'Voltou do investimento para a conta',
            source: 'manual',
          },
        }),
    remove,
  ]);
  return NextResponse.json({ movement });
}
