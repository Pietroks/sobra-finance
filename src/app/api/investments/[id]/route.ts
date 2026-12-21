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

  const existing = await prisma.investment.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Investimento não encontrado' }, { status: 404 });
  }

  const updated = await prisma.investment.update({
    where: { id },
    data: {
      ...(typeof body.name === 'string' && body.name.trim() ? { name: body.name.trim() } : {}),
      ...(typeof body.institution === 'string' && body.institution.trim()
        ? { institution: body.institution.trim() }
        : {}),
      ...(typeof body.currentValue === 'number' && Number.isFinite(body.currentValue)
        ? { currentValue: body.currentValue }
        : {}),
      ...(typeof body.amountInvested === 'number' && Number.isFinite(body.amountInvested)
        ? { amountInvested: body.amountInvested }
        : {}),
      ...(typeof body.rateLabel === 'string' ? { rateLabel: body.rateLabel.trim() } : {}),
      ...(body.cdiPercentage === null
        ? { cdiPercentage: null }
        : typeof body.cdiPercentage === 'number' && Number.isFinite(body.cdiPercentage)
          ? { cdiPercentage: body.cdiPercentage }
          : {}),
      ...(typeof body.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.startDate)
        ? { startDate: body.startDate }
        : {}),
      ...(typeof body.appliedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.appliedAt)
        ? { appliedAt: body.appliedAt }
        : {}),
      ...(typeof body.type === 'string' ? { type: body.type } : {}),
      ...(typeof body.liquidity === 'string' ? { liquidity: body.liquidity } : {}),
      ...(typeof body.isTaxFree === 'boolean' ? { isTaxFree: body.isTaxFree } : {}),
      ...(body.targetAmount === null
        ? { targetAmount: null }
        : typeof body.targetAmount === 'number' && Number.isFinite(body.targetAmount)
          ? { targetAmount: body.targetAmount > 0 ? body.targetAmount : null }
          : {}),
      ...(body.monthlyGoal === null
        ? { monthlyGoal: null }
        : typeof body.monthlyGoal === 'number' && Number.isFinite(body.monthlyGoal)
          ? { monthlyGoal: body.monthlyGoal > 0 ? body.monthlyGoal : null }
          : {}),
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
  await prisma.investment.deleteMany({
    where: { id, userId: session.userId },
  });

  return NextResponse.json({ ok: true });
}
