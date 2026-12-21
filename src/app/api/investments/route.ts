import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json();
  const inv = await prisma.investment.create({
    data: {
      userId: session.userId,
      name: String(body.name || 'Investimento'),
      institution: String(body.institution || 'C6 Bank'),
      type: String(body.type || 'cdb_liquidez'),
      amountInvested: Number(body.amountInvested || 0),
      currentValue: Number(body.currentValue || body.amountInvested || 0),
      rateLabel: String(body.rateLabel || '100% CDI'),
      cdiPercentage: body.cdiPercentage ? Number(body.cdiPercentage) : null,
      isTaxFree: Boolean(body.isTaxFree),
      liquidity: String(body.liquidity || 'imediata_d0'),
      startDate: String(body.startDate || new Date().toISOString().slice(0, 10)),
      appliedAt: String(body.startDate || new Date().toISOString().slice(0, 10)),
      maturityDate: body.maturityDate ? String(body.maturityDate) : null,
      targetAmount:
        typeof body.targetAmount === 'number' && Number.isFinite(body.targetAmount) && body.targetAmount > 0
          ? body.targetAmount
          : null,
      monthlyGoal:
        typeof body.monthlyGoal === 'number' && Number.isFinite(body.monthlyGoal) && body.monthlyGoal > 0
          ? body.monthlyGoal
          : null,
      notes: body.notes ? String(body.notes) : null,
    },
  });

  return NextResponse.json(inv);
}
