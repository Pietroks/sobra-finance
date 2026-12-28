import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { setSessionCookie, verifyPassword } from '@/lib/auth';
import { clearFailures, getLockMinutes, registerFailure } from '@/lib/throttle';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Preencha e-mail e senha.' }, { status: 400 });
    }

    const throttleKey = `login:${email}`;
    const lockMinutes = await getLockMinutes(throttleKey);
    if (lockMinutes > 0) {
      return NextResponse.json(
        { error: `Muitas tentativas erradas. Tente de novo em ${lockMinutes} min.` },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const valid = user ? await verifyPassword(password, user.passwordHash) : false;
    if (!user || !valid) {
      await registerFailure(throttleKey);
      return NextResponse.json({ error: 'E-mail ou senha inválidos.' }, { status: 401 });
    }
    await clearFailures(throttleKey);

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
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Erro interno ao fazer login.' }, { status: 500 });
  }
}
