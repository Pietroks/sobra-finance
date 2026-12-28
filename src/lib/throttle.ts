import { prisma } from './prisma';

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

// Retorna quantos minutos faltam se a chave estiver bloqueada; 0 se pode tentar
export async function getLockMinutes(key: string): Promise<number> {
  const row = await prisma.authThrottle.findUnique({ where: { key } });
  if (!row?.lockedUntil) return 0;
  const ms = row.lockedUntil.getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 60000) : 0;
}

export async function registerFailure(key: string): Promise<void> {
  const now = new Date();
  const row = await prisma.authThrottle.findUnique({ where: { key } });
  if (!row || now.getTime() - row.firstAt.getTime() > WINDOW_MS) {
    await prisma.authThrottle.upsert({
      where: { key },
      create: { key, failures: 1, firstAt: now },
      update: { failures: 1, firstAt: now, lockedUntil: null },
    });
    return;
  }
  const failures = row.failures + 1;
  await prisma.authThrottle.update({
    where: { key },
    data: {
      failures,
      lockedUntil: failures >= MAX_FAILURES ? new Date(now.getTime() + LOCK_MS) : row.lockedUntil,
    },
  });
}

export async function clearFailures(key: string): Promise<void> {
  await prisma.authThrottle.deleteMany({ where: { key } });
}

/** Endereço de quem fez a requisição (na Vercel, x-forwarded-for é definido pela plataforma). */
export function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'desconhecido';
}
