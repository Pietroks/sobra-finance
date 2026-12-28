import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getSession } from '@/lib/auth';
import { BackupData, parseBackup } from '@/lib/backup';
import { prisma } from '@/lib/prisma';

/** Substitui os dados da conta pelos de uma cópia (JSON) exportada pelo próprio Sobra. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const { userId } = session;

  let data: BackupData;
  try {
    data = parseBackup(await request.json(), () => randomUUID().replace(/-/g, ''));
  } catch (error) {
    const message =
      error instanceof SyntaxError || !(error instanceof Error)
        ? 'Este arquivo não é uma cópia do Sobra.'
        : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const own = <T extends object>(rows: T[]) => rows.map((r) => ({ ...r, userId }));
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId } }),
    prisma.recurringBill.deleteMany({ where: { userId } }),
    prisma.investment.deleteMany({ where: { userId } }),
    prisma.recurringBill.createMany({ data: own(data.recurringBills) }),
    prisma.transaction.createMany({ data: own(data.transactions) }),
    prisma.investment.createMany({ data: own(data.investments) }),
    prisma.user.update({
      where: { id: userId },
      data: {
        accountName: data.accountName,
        initialBalance: data.initialBalance,
        balanceMonth: data.balanceMonth,
      },
    }),
  ]);

  return NextResponse.json({
    transactions: data.transactions.length,
    recurringBills: data.recurringBills.length,
    investments: data.investments.length,
  });
}
