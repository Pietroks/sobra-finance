import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addDays, buildDuePayload, getDueItems, sendPushToUser, todayInBrazil } from '@/lib/push';
import { computeMonthClosing } from '@/lib/health';
import { getPluggyOwnerId, pluggyConfigured } from '@/lib/pluggy';
import { isFreeSpending } from '@/lib/financeMath';
import { syncBank } from '@/lib/bankSync';
import { dueDayInMonth, formatMonthLabel, shiftMonth } from '@/lib/format';
import type { Transaction } from '@/types/finance';

export const maxDuration = 60;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

async function once(userId: string, kind: string, date: string): Promise<boolean> {
  try {
    await prisma.notificationLog.create({ data: { userId, kind, date } });
    return true;
  } catch {
    return false; // já enviado
  }
}

export const dynamic = 'force-dynamic';

// Rodado 1x por dia pelo Vercel Cron (ver vercel.json). Cada lembrete é registrado em
// NotificationLog, então chamadas repetidas no mesmo dia não enviam nada de novo.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  if (!secret) {
    console.warn('CRON_SECRET não configurado: qualquer pessoa pode acionar esta rotina.');
  }

  const today = todayInBrazil();
  const tomorrow = addDays(today, 1);

  // Sincroniza com o banco antes dos lembretes (contas pagas no banco não geram aviso)
  let bankSync: unknown = null;
  if (pluggyConfigured()) {
    const ownerId = await getPluggyOwnerId();
    if (ownerId) {
      try {
        const r = await syncBank(ownerId);
        bankSync = r;
        if (r.newBankInvestments > 0 && (await once(ownerId, 'bank_new_investment', today))) {
          await sendPushToUser(ownerId, {
            title: 'Aplicação nova no banco',
            body: 'Apareceu uma aplicação no C6 que o app não sabe a qual investimento pertence. Toque para escolher.',
            url: '/',
            tag: 'bank_new_investment',
          });
        }
        const pending = await prisma.transaction.count({ where: { userId: ownerId, needsReview: true } });
        if (pending > 0 && r.toReview > 0 && (await once(ownerId, 'bank_review', today))) {
          await sendPushToUser(ownerId, {
            title: 'Compras para classificar',
            body: `${pending} ${pending === 1 ? 'compra no débito veio' : 'compras no débito vieram'} do banco sem categoria. Toque para escolher.`,
            url: '/',
            tag: 'bank_review',
          });
        }
      } catch (error) {
        console.error('bank sync (cron)', error);
        bankSync = { error: String(error) };
        if (await once(ownerId, 'bank_error', today)) {
          await sendPushToUser(ownerId, {
            title: 'Não consegui falar com o banco',
            body: 'A sincronização com o C6 falhou hoje. Se continuar, confira a conexão no Pluggy Passport.',
            url: '/',
            tag: 'bank_error',
          });
        }
      }
    }
  }

  const users = await prisma.user.findMany({
    where: { notifyMode: { not: 'off' }, pushSubscriptions: { some: {} } },
    select: { id: true, notifyMode: true, variableBudget: true, lastBankCheckAt: true },
  });

  let sent = 0;
  for (const user of users) {
    const checks: { kind: 'today' | 'tomorrow'; date: string }[] = [];
    if (user.notifyMode === 'both' || user.notifyMode === 'same_day') {
      checks.push({ kind: 'today', date: today });
    }
    if (user.notifyMode === 'both' || user.notifyMode === 'day_before') {
      checks.push({ kind: 'tomorrow', date: tomorrow });
    }

    for (const check of checks) {
      const items = await getDueItems(user.id, check.date);
      if (items.length === 0) continue;
      try {
        await prisma.notificationLog.create({
          data: { userId: user.id, kind: check.kind, date: check.date },
        });
      } catch {
        continue; // já avisado
      }
      const delivered = await sendPushToUser(user.id, buildDuePayload(items, check.kind));
      if (delivered > 0) sent += 1;
    }
  }

  // Pague-se primeiro (dia do salário) e fechamento do mês (dia 1)
  const day = Number(today.slice(8, 10));
  const monthKey = today.slice(0, 7);
  for (const user of users) {
    const bills = await prisma.recurringBill.findMany({
      where: { userId: user.id, active: true, kind: 'income' },
    });
    const payday = bills.some(
      (b) =>
        dueDayInMonth(b.dayOfMonth, monthKey) === day &&
        (!b.startMonth || monthKey >= b.startMonth) &&
        (!b.endMonth || monthKey <= b.endMonth)
    );
    if (payday && (await once(user.id, 'payday', today))) {
      const ok = await sendPushToUser(user.id, {
        title: 'Dia de salário: pague-se primeiro',
        body: 'Antes de gastar, separe a parte da reserva e dos cofrinhos. Toque para guardar no Sobra.',
        url: '/',
        tag: 'payday',
      });
      if (ok > 0) sent += 1;
    }

    if (day === 1) {
      const prev = shiftMonth(monthKey, -1);
      const txs = (await prisma.transaction.findMany({
        where: { userId: user.id, monthKey: prev },
      })) as unknown as Transaction[];
      const c = computeMonthClosing(txs, prev);
      if ((c.income > 0 || c.spent > 0) && (await once(user.id, 'closing', prev))) {
        const ok = await sendPushToUser(user.id, {
          title: `Fechamento de ${formatMonthLabel(prev)}`,
          body: `Entrou ${brl.format(c.income)}, gastou ${brl.format(c.spent)} e guardou ${brl.format(c.saved)}.`,
          url: '/',
          tag: 'closing',
        });
        if (ok > 0) sent += 1;
      }
    }
  }

  // Teto de gastos (75% e 100%) e conferência semanal com o banco (domingo)
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  for (const user of users) {
    if (user.variableBudget && user.variableBudget > 0) {
      const txs = await prisma.transaction.findMany({
        where: { userId: user.id, monthKey, isPaid: true, kind: 'expense', isMandatory: false },
        select: { amount: true, category: true, notes: true, kind: true, isPaid: true, isMandatory: true },
      });
      const spent = txs
        .filter((t) => isFreeSpending({ ...t, kind: t.kind as 'expense', category: t.category as 'outros', notes: t.notes ?? undefined }))
        .reduce((acc, t) => acc + t.amount, 0);
      const pct = spent / user.variableBudget;
      const level = pct >= 1 ? 'budget100' : pct >= 0.75 ? 'budget75' : null;
      if (level && (await once(user.id, level, monthKey))) {
        const ok = await sendPushToUser(user.id, {
          title: level === 'budget100' ? 'Teto do dia a dia estourado' : 'Você já usou 75% do teto do mês',
          body: `Gastos do dia a dia: ${brl.format(spent)} de ${brl.format(user.variableBudget)}.`,
          url: '/',
          tag: 'budget',
        });
        if (ok > 0) sent += 1;
      }
    }

    const lastCheck = user.lastBankCheckAt ? user.lastBankCheckAt.getTime() : 0;
    const staleDays = (Date.now() - lastCheck) / (24 * 60 * 60 * 1000);
    if (weekday === 0 && staleDays >= 6 && (await once(user.id, 'bank_check', today))) {
      const ok = await sendPushToUser(user.id, {
        title: 'Hora de conferir com o banco',
        body: 'Leva 1 minuto: copie o saldo da conta e dos investimentos para o Sobra ficar igual ao C6.',
        url: '/',
        tag: 'bank_check',
      });
      if (ok > 0) sent += 1;
    }
  }

  return NextResponse.json(secret ? { ok: true, today, users: users.length, sent, bankSync } : { ok: true });
}
