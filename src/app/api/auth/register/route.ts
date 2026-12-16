import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, setSessionCookie } from '@/lib/auth';
import { getMonthKey, getTodayISO } from '@/lib/format';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const name = String(body.name || '').trim() || 'Usuário';
    const password = String(body.password || '');
    const initialBalance = Number(body.initialBalance || 0);
    const seedDemo = Boolean(body.seedDemo);

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }
    if (password.length < 4) {
      return NextResponse.json(
        { error: 'A senha precisa ter pelo menos 4 caracteres.' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'Já existe uma conta cadastrada com este e-mail.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const monthKey = getMonthKey();
    const today = getTodayISO();

    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        accountName: 'C6 Bank (Principal)',
        initialBalance: Number.isFinite(initialBalance) ? initialBalance : 0,
        ...(seedDemo
          ? {
              recurringBills: {
                create: [
                  {
                    title: 'Aluguel / Moradia',
                    amount: 1200,
                    kind: 'expense',
                    category: 'moradia',
                    dayOfMonth: 5,
                    isMandatory: true,
                    active: true,
                  },
                  {
                    title: 'Fatura Cartão C6',
                    amount: 780,
                    kind: 'expense',
                    category: 'cartao',
                    dayOfMonth: 10,
                    isMandatory: true,
                    active: true,
                  },
                  {
                    title: 'Internet + Celular',
                    amount: 160,
                    kind: 'expense',
                    category: 'contas',
                    dayOfMonth: 15,
                    isMandatory: true,
                    active: true,
                  },
                ],
              },
              transactions: {
                create: [
                  {
                    title: 'Mercado da semana',
                    amount: 185.5,
                    kind: 'expense',
                    category: 'alimentacao',
                    date: today,
                    monthKey,
                    frequency: 'daily',
                    isMandatory: false,
                    isPaid: true,
                    source: 'manual',
                  },
                ],
              },
              investments: {
                create: [
                  {
                    name: 'CDB Liquidez Diária C6',
                    institution: 'C6 Bank',
                    type: 'cdb_liquidez',
                    amountInvested: 1500,
                    currentValue: 1542.8,
                    rateLabel: '101,5% CDI',
                    cdiPercentage: 101.5,
                    isTaxFree: false,
                    liquidity: 'imediata_d0',
                    startDate: today,
                  },
                ],
              },
            }
          : {}),
      },
    });

    await setSessionCookie({ userId: user.id, email: user.email, name: user.name });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        accountName: user.accountName,
        initialBalance: user.initialBalance,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Erro interno ao criar conta.' }, { status: 500 });
  }
}
