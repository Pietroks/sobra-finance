import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { sendPushToUser } from '@/lib/push';

export const dynamic = 'force-dynamic';

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  }
  const delivered = await sendPushToUser(session.userId, {
    title: 'Notificações do Sobra ativadas',
    body: 'Você vai ser avisado quando uma conta obrigatória estiver para vencer.',
    url: '/',
    tag: 'test',
  });
  return NextResponse.json({ ok: delivered > 0, delivered });
}
