import { NextResponse } from 'next/server';
import { hashPassword, setSessionCookie, verifyPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const recoveryCode = String(body.recoveryCode || '')
      .replace(/[^A-Z0-9]/gi, '')
      .toUpperCase();
    const newPassword = String(body.newPassword || '');

    if (!email || !recoveryCode) {
      return NextResponse.json(
        { error: 'Informe seu e-mail e a chave de recuperação.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 4) {
      return NextResponse.json(
        { error: 'A nova senha deve ter pelo menos 4 caracteres.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        recoveryCodeHash: true,
      },
    });

    if (!user || !user.recoveryCodeHash) {
      return NextResponse.json(
        { error: 'E-mail ou chave de recuperação inválidos.' },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(recoveryCode, user.recoveryCodeHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'E-mail ou chave de recuperação inválidos.' },
        { status: 401 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        recoveryCodeHash: null, // Uso único por segurança — o usuário gera uma nova após entrar
      },
    });

    await setSessionCookie({ userId: user.id, email: user.email, name: user.name });

    return NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, name: user.name },
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'Erro ao redefinir a senha.' }, { status: 500 });
  }
}
