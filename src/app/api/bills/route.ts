import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }

  const body = await request.json();
  const rawStartMonth =
    typeof body.startMonth === 'string' && /^\d{4}-\d{2}$/.test(body.startMonth.trim())
      ? body.startMonth.trim()
      : null;
  const rawEndMonth =
    typeof body.endMonth === 'string' && /^\d{4}-\d{2}$/.test(body.endMonth.trim())
      ? body.endMonth.trim()
      : null;

  const bill = await prisma.recurringBill.create({
    data: {
      userId: session.userId,
      title: String(body.title || 'Conta Fixa'),
      amount: Number(body.amount || 0),
      kind: String(body.kind || 'expense'),
      category: String(body.category || 'contas'),
      dayOfMonth: Math.min(31, Math.max(1, Number(body.dayOfMonth || 10))),
      startMonth: rawStartMonth,
      endMonth: rawEndMonth,
      isMandatory: Boolean(body.isMandatory ?? true),
      active: true,
    },
  });

  return NextResponse.json(bill);
}
