import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSession, hashPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRecoveryCode(): string {
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `SOBRA-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export async function POST() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const code = generateRecoveryCode();
    const normalized = code.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const recoveryCodeHash = await hashPassword(normalized);

    await prisma.user.update({
      where: { id: session.userId },
      data: { recoveryCodeHash },
    });

    return NextResponse.json({ recoveryCode: code });
  } catch (error) {
    console.error('Recovery code error:', error);
    return NextResponse.json({ error: 'Erro ao gerar chave de recuperação.' }, { status: 500 });
  }
}
