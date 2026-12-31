import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isPluggyOwner } from '@/lib/pluggy';

export const dynamic = 'force-dynamic';

// Liga (ou desliga) um investimento do banco a um investimento do app.
// Body: { bankId: string, investmentId: string | null }
export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!(await isPluggyOwner(session.userId))) return NextResponse.json({ error: 'Sem acesso' }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const bankId = typeof body.bankId === 'string' ? body.bankId.trim() : '';
  const investmentId = typeof body.investmentId === 'string' && body.investmentId ? body.investmentId : null;
  if (!bankId || bankId.length > 100) return NextResponse.json({ error: 'Investimento do banco inválido' }, { status: 400 });

  const all = await prisma.investment.findMany({
    where: { userId: session.userId },
    select: { id: true, bankInvestmentIds: true },
  });
  if (investmentId && !all.some((i) => i.id === investmentId)) {
    return NextResponse.json({ error: 'Investimento não encontrado' }, { status: 404 });
  }

  // Um investimento do banco fica ligado a no máximo um item do app
  const ops = all
    .map((inv) => {
      const without = inv.bankInvestmentIds.filter((id) => id !== bankId);
      const next = inv.id === investmentId ? [...without, bankId] : without;
      const changed = next.length !== inv.bankInvestmentIds.length || next.some((id, i) => id !== inv.bankInvestmentIds[i]);
      return changed ? prisma.investment.update({ where: { id: inv.id }, data: { bankInvestmentIds: next } }) : null;
    })
    .filter((op): op is NonNullable<typeof op> => op !== null);
  if (ops.length) await prisma.$transaction(ops);

  return NextResponse.json({ ok: true });
}
