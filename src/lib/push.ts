import webpush from 'web-push';
import { dueDayInMonth } from './format';
import { prisma } from './prisma';

export type NotifyMode = 'both' | 'same_day' | 'day_before' | 'off';
export const NOTIFY_MODES: NotifyMode[] = ['both', 'same_day', 'day_before', 'off'];

const VAPID_PUBLIC = 'vapid_public_key';
const VAPID_PRIVATE = 'vapid_private_key';

let cachedKeys: { publicKey: string; privateKey: string } | null = null;

// Chaves VAPID geradas uma única vez e guardadas no banco (não precisa de variável de ambiente)
export async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  if (cachedKeys) return cachedKeys;
  const rows = await prisma.appConfig.findMany({
    where: { key: { in: [VAPID_PUBLIC, VAPID_PRIVATE] } },
  });
  const pub = rows.find((r) => r.key === VAPID_PUBLIC)?.value;
  const priv = rows.find((r) => r.key === VAPID_PRIVATE)?.value;
  if (pub && priv) {
    cachedKeys = { publicKey: pub, privateKey: priv };
    return cachedKeys;
  }
  const generated = webpush.generateVAPIDKeys();
  try {
    await prisma.$transaction([
      prisma.appConfig.create({ data: { key: VAPID_PUBLIC, value: generated.publicKey } }),
      prisma.appConfig.create({ data: { key: VAPID_PRIVATE, value: generated.privateKey } }),
    ]);
    cachedKeys = generated;
    return cachedKeys;
  } catch {
    // Outra requisição criou ao mesmo tempo: usa as que ficaram salvas
    const again = await prisma.appConfig.findMany({
      where: { key: { in: [VAPID_PUBLIC, VAPID_PRIVATE] } },
    });
    const p = again.find((r) => r.key === VAPID_PUBLIC)?.value;
    const k = again.find((r) => r.key === VAPID_PRIVATE)?.value;
    if (!p || !k) throw new Error('vapid_unavailable');
    cachedKeys = { publicKey: p, privateKey: k };
    return cachedKeys;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

// Envia para todos os aparelhos do usuário; remove inscrições expiradas. Retorna quantos receberam.
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  if (subs.length === 0) return 0;
  const keys = await getVapidKeys();
  webpush.setVapidDetails('mailto:suporte@sobra.app', keys.publicKey, keys.privateKey);

  let delivered = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12 }
        );
        delivered += 1;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
        }
      }
    })
  );
  return delivered;
}

// Data de hoje no fuso de Brasília (sem horário de verão desde 2019)
export function todayInBrazil(now = new Date()): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface DueItem {
  title: string;
  amount: number;
}

// Contas obrigatórias (não pagas) que vencem na data informada
export async function getDueItems(userId: string, date: string): Promise<DueItem[]> {
  const monthKey = date.slice(0, 7);
  const day = Number(date.slice(8, 10));

  const [txs, bills] = await Promise.all([
    prisma.transaction.findMany({ where: { userId, monthKey } }),
    prisma.recurringBill.findMany({ where: { userId, active: true } }),
  ]);

  const items: DueItem[] = txs
    .filter((t) => t.kind === 'expense' && t.isMandatory && !t.isPaid && t.date === date)
    .map((t) => ({ title: t.title, amount: t.amount }));

  const materialized = new Set(txs.map((t) => t.recurringRuleId).filter(Boolean));
  for (const b of bills) {
    if (b.kind !== 'expense' || !b.isMandatory) continue;
    if (b.startMonth && monthKey < b.startMonth) continue;
    if (b.endMonth && monthKey > b.endMonth) continue;
    if (materialized.has(b.id)) continue;
    if (dueDayInMonth(b.dayOfMonth, monthKey) !== day) continue;
    items.push({ title: b.title, amount: b.amount });
  }
  return items;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function buildDuePayload(items: DueItem[], when: 'today' | 'tomorrow'): PushPayload {
  const label = when === 'today' ? 'Hoje' : 'Amanhã';
  const total = items.reduce((s, i) => s + i.amount, 0);
  if (items.length === 1) {
    return {
      title: `${label} vence: ${items[0].title}`,
      body: `${brl.format(items[0].amount)} • Toque para abrir o Sobra e marcar como paga.`,
      url: '/',
      tag: `due-${when}`,
    };
  }
  const list = items.map((i) => `${i.title} ${brl.format(i.amount)}`).join(', ');
  return {
    title: `${label} vencem ${items.length} contas (${brl.format(total)})`,
    body: list,
    url: '/',
    tag: `due-${when}`,
  };
}
