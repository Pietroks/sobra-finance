import { NextResponse } from 'next/server';
import { clearSessionCookie, getSession, verifyPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { clearFailures, getLockMinutes, registerFailure } from '@/lib/throttle';

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json();
  const data: {
    accountName?: string;
    initialBalance?: number;
    variableBudget?: number | null;
    lastBankCheckAt?: Date;
  } = {};

  if (typeof body.accountName === 'string' && body.accountName.trim()) {
    data.accountName = body.accountName.trim();
  }
  if (typeof body.initialBalance === 'number' && Number.isFinite(body.initialBalance)) {
    data.initialBalance = body.initialBalance;
  }
  if (body.variableBudget === null) {
    data.variableBudget = null;
  } else if (
    typeof body.variableBudget === 'number' &&
    Number.isFinite(body.variableBudget) &&
    body.variableBudget >= 0 &&
    body.variableBudget <= 1_000_000
  ) {
    data.variableBudget = Number(body.variableBudget.toFixed(2));
  }
  if (body.bankChecked === true) {
    data.lastBankCheckAt = new Date();
  }

  const updated = await prisma.user.update({
    where: { id: session.userId },
    data,
    select: { accountName: true, initialBalance: true, variableBudget: true, lastBankCheckAt: true },
  });

  return NextResponse.json(updated);
}

/** Exclui a conta e todos os dados do usuário. Exige a senha e não tem volta. */
export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const { userId, email } = session;
  const throttleKey = `password:${userId}`;
  const lockMinutes = await getLockMinutes(throttleKey);
  if (lockMinutes > 0) {
    return NextResponse.json(
      { error: `Muitas tentativas erradas. Tente de novo em ${lockMinutes} min.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user || !(await verifyPassword(String(body.password || ''), user.passwordHash))) {
    await registerFailure(throttleKey);
    return NextResponse.json({ error: 'Senha incorreta.' }, { status: 400 });
  }

  await clearFailures(throttleKey);
  await prisma.$transaction([
    prisma.notificationLog.deleteMany({ where: { userId } }),
    prisma.authThrottle.deleteMany({
      where: { key: { in: [`login:${email}`, `reset:${email}`] } },
    }),
    // Lançamentos, contas fixas, investimentos e aparelhos são apagados em cascata
    prisma.user.delete({ where: { id: userId } }),
  ]);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
