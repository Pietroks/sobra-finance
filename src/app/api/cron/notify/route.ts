import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addDays, buildDuePayload, getDueItems, sendPushToUser, todayInBrazil } from '@/lib/push';

export const dynamic = 'force-dynamic';

// Rodado 1x por dia pelo Vercel Cron (ver vercel.json). Cada lembrete é registrado em
// NotificationLog, então chamadas repetidas no mesmo dia não enviam nada de novo.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const today = todayInBrazil();
  const tomorrow = addDays(today, 1);

  const users = await prisma.user.findMany({
    where: { notifyMode: { not: 'off' }, pushSubscriptions: { some: {} } },
    select: { id: true, notifyMode: true },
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

  return NextResponse.json({ ok: true, today, users: users.length, sent });
}
