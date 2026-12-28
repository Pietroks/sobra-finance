import { NextResponse } from 'next/server';
import { getSession, hashPassword, setSessionCookie, verifyPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { clearFailures, getLockMinutes, registerFailure } from '@/lib/throttle';

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = await request.json();
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (!currentPassword) {
      return NextResponse.json({ error: 'Informe sua senha atual.' }, { status: 400 });
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'A nova senha deve ter pelo menos 8 caracteres.' },
        { status: 400 }
      );
    }

    const throttleKey = `password:${session.userId}`;
    const lockMinutes = await getLockMinutes(throttleKey);
    if (lockMinutes > 0) {
      return NextResponse.json(
        { error: `Muitas tentativas erradas. Tente de novo em ${lockMinutes} min.` },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, passwordHash: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      await registerFailure(throttleKey);
      return NextResponse.json({ error: 'Senha atual incorreta.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(newPassword);
    await clearFailures(throttleKey);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    });
    // Os outros aparelhos saem da conta; este continua conectado
    await setSessionCookie({ ...session, sessionVersion: updated.sessionVersion });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ error: 'Erro ao alterar a senha.' }, { status: 500 });
  }
}
