import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';

export const SESSION_COOKIE_NAME = 'sobra_session';

let cachedSecret: Uint8Array | null = null;

// Usa AUTH_SECRET se existir. Sem ela, NUNCA usa um segredo fixo no código (qualquer pessoa
// poderia forjar uma sessão): gera um segredo aleatório uma vez e guarda no banco.
async function getSecretKey(): Promise<Uint8Array> {
  if (cachedSecret) return cachedSecret;
  const envSecret = process.env.AUTH_SECRET;
  if (envSecret) {
    cachedSecret = new TextEncoder().encode(envSecret);
    return cachedSecret;
  }
  const { prisma } = await import('./prisma');
  const key = 'auth_secret';
  let row = await prisma.appConfig.findUnique({ where: { key } });
  if (!row) {
    const generated = Buffer.from(crypto.getRandomValues(new Uint8Array(48))).toString('base64url');
    try {
      row = await prisma.appConfig.create({ data: { key, value: generated } });
    } catch {
      row = await prisma.appConfig.findUnique({ where: { key } });
    }
  }
  if (!row) throw new Error('auth_secret_unavailable');
  cachedSecret = new TextEncoder().encode(row.value);
  return cachedSecret;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
}

export async function createSessionToken(payload: SessionPayload & { sessionVersion: number }): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(await getSecretKey());
}

export async function setSessionCookie(
  payload: SessionPayload & { sessionVersion: number }
): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  // Falha de banco NÃO pode virar "não autenticado": por isso fica fora do try/catch
  const secret = await getSecretKey();
  let userId: string;
  let version: number;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload.userId !== 'string') return null;
    userId = payload.userId;
    // Sessões criadas antes desta versão não têm o campo e valem como 0
    version = typeof payload.sessionVersion === 'number' ? payload.sessionVersion : 0;
  } catch {
    return null; // token inválido ou expirado
  }

  const { prisma } = await import('./prisma');
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, sessionVersion: true },
  });
  if (!user || user.sessionVersion !== version) return null;
  return { userId: user.id, email: user.email, name: user.name };
}
