import { NextResponse } from 'next/server';
import { billData, InputError } from '@/lib/apiInput';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const bill = await prisma.recurringBill.create({ data: billData(body, session.userId) });
    return NextResponse.json(bill);
  } catch (error) {
    if (error instanceof InputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
