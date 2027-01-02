import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isPluggyOwner, pluggyConfigured } from '@/lib/pluggy';
import { syncBank } from '@/lib/bankSync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!pluggyConfigured() || !(await isPluggyOwner(session.userId))) {
    return NextResponse.json({ error: 'Sincronização com o banco não está ativa nesta conta' }, { status: 403 });
  }
  try {
    // Pelo botão: pede ao banco os dados de agora antes de sincronizar (refresh: false só relê os últimos dados)
    const body = await request.json().catch(() => ({}));
    const refresh = body?.refresh !== false;
    return NextResponse.json(await syncBank(session.userId, { refresh }));
  } catch (error) {
    console.error('bank sync', error);
    return NextResponse.json({ error: 'Não foi possível falar com o banco agora. Tente de novo.' }, { status: 502 });
  }
}
