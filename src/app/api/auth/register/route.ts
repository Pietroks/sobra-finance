import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, setSessionCookie } from '@/lib/auth';
import { todayInBrazil } from '@/lib/push';
import { clientIp, getLockMinutes, registerFailure } from '@/lib/throttle';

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
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'A senha precisa ter pelo menos 8 caracteres.' },
        { status: 400 }
      );
    }

    // Limita a criação de contas em massa a partir do mesmo endereço
    const throttleKey = `register:${clientIp(request)}`;
    const lockMinutes = await getLockMinutes(throttleKey);
    if (lockMinutes > 0) {
      return NextResponse.json(
        { error: `Muitas tentativas de cadastro. Tente de novo em ${lockMinutes} min.` },
        { status: 429 }
      );
    }
    await registerFailure(throttleKey);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'Já existe uma conta cadastrada com este e-mail.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const today = todayInBrazil();
    const monthKey = today.slice(0, 7);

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
                    rateLabel: '102% CDI',
                    cdiPercentage: 102,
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

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      sessionVersion: user.sessionVersion,
    });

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
