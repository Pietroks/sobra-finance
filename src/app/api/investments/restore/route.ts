import { NextResponse } from 'next/server';
import { InputError, investmentData, transactionData } from '@/lib/apiInput';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { todayInBrazil } from '@/lib/push';

/** Desfaz um resgate total: o investimento volta e a entrada na conta sai, tudo junto. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const { userId } = session;
  try {
    const body = await request.json();
    const create = prisma.investment.create({
      data: investmentData(
        { ...body.investment, restoreId: body.investment?.id },
        userId,
        todayInBrazil()
      ),
    });
    const movementId = typeof body.movementId === 'string' ? body.movementId : null;
    if (!movementId) return NextResponse.json({ investment: await create });

    const where = { id: movementId, userId };
    if (body.previousMovement) {
      // O resgate tinha usado um lançamento planejado: ele volta a ser planejado
      const { title, amount, date, monthKey, isPaid } = transactionData(
        body.previousMovement,
        userId,
        null
      );
      const [investment] = await prisma.$transaction([
        create,
        prisma.transaction.updateMany({ where, data: { title, amount, date, monthKey, isPaid } }),
      ]);
      return NextResponse.json({ investment });
    }
    const [investment] = await prisma.$transaction([
      create,
      prisma.transaction.deleteMany({ where }),
    ]);
    return NextResponse.json({ investment });
  } catch (error) {
    if (error instanceof InputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
