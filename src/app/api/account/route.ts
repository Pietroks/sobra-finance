import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json();
  const data: { accountName?: string; initialBalance?: number } = {};

  if (typeof body.accountName === 'string' && body.accountName.trim()) {
    data.accountName = body.accountName.trim();
  }
  if (typeof body.initialBalance === 'number' && Number.isFinite(body.initialBalance)) {
    data.initialBalance = body.initialBalance;
  }

  const updated = await prisma.user.update({
    where: { id: session.userId },
    data,
    select: { accountName: true, initialBalance: true },
  });

  return NextResponse.json(updated);
}
