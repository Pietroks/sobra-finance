import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getVapidKeys, NOTIFY_MODES, NotifyMode } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Chave pública + preferência do usuário
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const [keys, user, count] = await Promise.all([
    getVapidKeys(),
    prisma.user.findUnique({ where: { id: session.userId }, select: { notifyMode: true } }),
    prisma.pushSubscription.count({ where: { userId: session.userId } }),
  ]);
  return NextResponse.json({
    publicKey: keys.publicKey,
    mode: user?.notifyMode ?? 'both',
    devices: count,
  });
}

// Inscreve este aparelho
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const body = await request.json();
  const sub = body?.subscription;
  const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint : '';
  const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh : '';
  const auth = typeof sub?.keys?.auth === 'string' ? sub.keys.auth : '';
  if (!endpoint.startsWith('https://') || !p256dh || !auth) {
    return NextResponse.json({ error: 'Inscrição inválida' }, { status: 400 });
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: session.userId, endpoint, p256dh, auth },
    update: { userId: session.userId, p256dh, auth },
  });
  return NextResponse.json({ ok: true });
}

// Altera quando avisar
export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const body = await request.json();
  const mode = body?.mode as NotifyMode;
  if (!NOTIFY_MODES.includes(mode)) {
    return NextResponse.json({ error: 'Opção inválida' }, { status: 400 });
  }
  await prisma.user.update({ where: { id: session.userId }, data: { notifyMode: mode } });
  return NextResponse.json({ ok: true, mode });
}

// Desativa neste aparelho
export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
  if (endpoint) {
    await prisma.pushSubscription.deleteMany({ where: { userId: session.userId, endpoint } });
  }
  return NextResponse.json({ ok: true });
}
