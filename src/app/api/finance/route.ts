import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      transactions: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
      recurringBills: { orderBy: [{ dayOfMonth: 'asc' }, { createdAt: 'desc' }] },
      investments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 });
  }

  return NextResponse.json({
    accountName: user.accountName,
    initialBalance: user.initialBalance,
    monthlyBudgetAlertPercent: 75,
    bankSync: {
      bankName: 'C6 Bank',
      mode: 'manual',
    },
    transactions: user.transactions,
    recurringBills: user.recurringBills,
    investments: user.investments,
    updatedAt: user.updatedAt.toISOString(),
  });
}
