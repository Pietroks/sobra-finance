'use client';

import { formatBRL } from '../lib/format';

interface SyncResponse {
  created?: number;
  linked?: number;
  billsPaid?: number;
  faturaUpdated?: boolean;
  investmentsUpdated?: number;
  balanceAdjust?: number;
  error?: string;
}

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

/** Resumo em português do que a sincronização com o banco fez. */
export function describeSync(data: SyncResponse): string {
  const parts: string[] = [];
  const created = data.created ?? 0;
  const linked = data.linked ?? 0;
  const billsPaid = data.billsPaid ?? 0;
  const invUpdated = data.investmentsUpdated ?? 0;
  if (created) parts.push(`${created} ${plural(created, 'novo', 'novos')}`);
  if (linked) parts.push(`${linked} ${plural(linked, 'já lançado conferido', 'já lançados conferidos')}`);
  if (billsPaid) parts.push(`${billsPaid} ${plural(billsPaid, 'conta marcada como paga', 'contas marcadas como pagas')}`);
  if (data.faturaUpdated) parts.push('fatura atualizada');
  if (invUpdated) parts.push(`${invUpdated} ${plural(invUpdated, 'investimento', 'investimentos')} com o valor do banco`);
  const head = parts.length ? `Pronto: ${parts.join(', ')}.` : 'Tudo igual ao banco, nada novo.';
  const adj = Math.abs(data.balanceAdjust ?? 0) >= 0.01
    ? ` Saldo ajustado em ${formatBRL(data.balanceAdjust ?? 0)} para bater com o banco.`
    : '';
  return head + adj;
}

/** Ações da sincronização com o banco (Open Finance). Recarrega os dados do app depois. */
export function useBankActions(reload: () => Promise<void>) {
  // Busca no banco os movimentos, a fatura, os investimentos e o saldo
  async function syncBank(): Promise<string | null> {
    try {
      const res = await fetch('/api/bank/sync', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as SyncResponse;
      if (!res.ok) return data.error ?? 'Não foi possível sincronizar agora.';
      await reload();
      return describeSync(data);
    } catch {
      return 'Sem conexão. Tente de novo.';
    }
  }

  // Liga uma aplicação do banco a um investimento do app e já sincroniza o valor
  async function linkBankInvestment(bankId: string, investmentId: string | null): Promise<string | null> {
    try {
      const res = await fetch('/api/bank/investments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bankId, investmentId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as SyncResponse;
        return data.error ?? 'Não foi possível ligar o investimento.';
      }
      return await syncBank();
    } catch {
      return 'Sem conexão. Tente de novo.';
    }
  }

  return { syncBank, linkBankInvestment };
}
