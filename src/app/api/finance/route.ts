import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isPluggyOwner, pluggyConfigured } from '@/lib/pluggy';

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

  // Fixa o mês de referência do saldo: o mês do lançamento mais antigo (ou o mês atual).
  // Sem isso, na virada do mês o saldo voltaria ao valor inicial e perderia os lançamentos anteriores.
  let balanceMonth = user.balanceMonth;
  if (!balanceMonth) {
    const months = user.transactions.map((t) => t.monthKey).filter(Boolean).sort();
    balanceMonth =
      months[0] ?? new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 7);
    await prisma.user.update({ where: { id: user.id }, data: { balanceMonth } });
  }

  return NextResponse.json({
    accountName: user.accountName,
    initialBalance: user.initialBalance,
    balanceMonth,
    variableBudget: user.variableBudget ?? null,
    lastBankCheckAt: user.lastBankCheckAt ? user.lastBankCheckAt.toISOString() : null,
    monthlyBudgetAlertPercent: 75,
    bankSync: {
      bankName: 'C6 Bank',
      mode: pluggyConfigured() ? 'pluggy_ready' : 'manual',
    },
    bank: (await isPluggyOwner(user.id)) && pluggyConfigured()
      ? {
          configured: true,
          lastSyncAt: user.bankLastSyncAt ? user.bankLastSyncAt.toISOString() : null,
          syncFrom: user.bankSyncFrom ?? null,
          snapshot: user.bankSnapshot ?? null,
        }
      : null,
    transactions: user.transactions,
    recurringBills: user.recurringBills,
    investments: user.investments,
    updatedAt: user.updatedAt.toISOString(),
  });
}
