// Cliente mínimo da API da Pluggy (Open Finance) usando as credenciais pessoais do Pluggy Passport.
// Variáveis: PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET, PLUGGY_ITEM_IDS (separados por vírgula).
import { prisma } from '@/lib/prisma';

const BASE = 'https://api.pluggy.ai';

export function pluggyConfigured(): boolean {
  return Boolean(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET && process.env.PLUGGY_ITEM_IDS);
}

export function pluggyItemIds(): string[] {
  return (process.env.PLUGGY_ITEM_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

let cachedKey: { key: string; at: number } | null = null;

async function apiKey(): Promise<string> {
  if (cachedKey && Date.now() - cachedKey.at < 90 * 60 * 1000) return cachedKey.key;
  const res = await fetch(`${BASE}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: process.env.PLUGGY_CLIENT_ID, clientSecret: process.env.PLUGGY_CLIENT_SECRET }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Pluggy auth falhou (${res.status})`);
  const data = (await res.json()) as { apiKey: string };
  cachedKey = { key: data.apiKey, at: Date.now() };
  return data.apiKey;
}

export async function pluggyGet<T = unknown>(path: string): Promise<T> {
  const key = await apiKey();
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'X-API-KEY': key },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Pluggy ${path.split('?')[0]} falhou (${res.status})`);
  return (await res.json()) as T;
}

/**
 * Pede à Pluggy para buscar os dados no banco agora (em vez de esperar a atualização diária)
 * e espera terminar, até `timeoutMs`. Se a Pluggy recusar (limite de atualizações, permissão), segue com o que tem.
 */
export async function refreshItem(itemId: string, timeoutMs = 35000): Promise<{ refreshed: boolean; reason?: string }> {
  const key = await apiKey();
  const before = Date.now();
  const res = await fetch(`${BASE}/items/${itemId}`, {
    method: 'PATCH',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!res || !res.ok) return { refreshed: false, reason: res ? `status ${res.status}` : 'sem resposta' };
  while (Date.now() - before < timeoutMs) {
    await new Promise((r) => setTimeout(r, 3000));
    const item = await pluggyGet<{ status?: string; executionStatus?: string; lastUpdatedAt?: string }>(`/items/${itemId}`).catch(() => null);
    if (!item) continue;
    const done = item.status === 'UPDATED' && item.lastUpdatedAt && Date.parse(item.lastUpdatedAt) >= before - 5000;
    if (done) return { refreshed: true };
    if (item.status === 'LOGIN_ERROR' || item.status === 'OUTDATED') return { refreshed: false, reason: item.status };
  }
  return { refreshed: false, reason: 'demorou' };
}

export async function getPluggyOwnerId(): Promise<string | null> {
  const ownerEmail = process.env.PLUGGY_OWNER_EMAIL?.trim().toLowerCase();
  const u = ownerEmail
    ? await prisma.user.findUnique({ where: { email: ownerEmail }, select: { id: true } })
    : await prisma.user.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } });
  return u?.id ?? null;
}

// As credenciais são de uma pessoa: só o dono do app (primeira conta criada, ou PLUGGY_OWNER_EMAIL) usa a integração
export async function isPluggyOwner(userId: string): Promise<boolean> {
  const ownerEmail = process.env.PLUGGY_OWNER_EMAIL?.trim().toLowerCase();
  if (ownerEmail) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    return u?.email.toLowerCase() === ownerEmail;
  }
  const first = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' }, select: { id: true } });
  return first?.id === userId;
}
