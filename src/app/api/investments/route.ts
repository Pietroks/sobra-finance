import { NextResponse } from 'next/server';
import { InputError, investmentData } from '@/lib/apiInput';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { todayInBrazil } from '@/lib/push';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const inv = await prisma.investment.create({
      data: investmentData(body, session.userId, todayInBrazil()),
    });
    return NextResponse.json(inv);
  } catch (error) {
    if (error instanceof InputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
