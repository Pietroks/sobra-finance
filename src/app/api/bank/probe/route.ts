import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isPluggyOwner, pluggyConfigured, pluggyGet, pluggyItemIds } from '@/lib/pluggy';

export const dynamic = 'force-dynamic';

type Page<T> = { results: T[]; total?: number; totalPages?: number };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

// Diagnóstico: mostra o formato dos dados que o banco envia (sem números de conta)
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  if (!(await isPluggyOwner(session.userId))) return NextResponse.json({ error: 'Sem acesso' }, { status: 403 });
  if (!pluggyConfigured()) return NextResponse.json({ error: 'Pluggy não configurado' }, { status: 400 });

  const out: Any = { items: [] };
  for (const itemId of pluggyItemIds()) {
    const entry: Any = { itemId: itemId.slice(0, 4) };
    try {
      const item = await pluggyGet<Any>(`/items/${itemId}`);
      entry.item = { status: item.status, executionStatus: item.executionStatus, lastUpdatedAt: item.lastUpdatedAt, connector: item.connector?.name, products: item.products };
      const accounts = await pluggyGet<Page<Any>>(`/accounts?itemId=${itemId}`);
      entry.accounts = [];
      const from = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
      for (const a of accounts.results) {
        const acc: Any = { type: a.type, subtype: a.subtype, name: a.name, balance: a.balance, currency: a.currencyCode, creditData: a.creditData ?? null };
        try {
          const tx = await pluggyGet<{ results: Any[]; next?: string | null }>(`/v2/transactions?accountId=${a.id}&dateFrom=${from}`);
          acc.txTotal = tx.results.length;
          acc.hasMore = Boolean(tx.next);
          acc.txSample = tx.results.slice(0, 40).map((t: Any) => ({
            date: String(t.date).slice(0, 10), description: t.description, amount: t.amount, type: t.type,
            category: t.category, categoryId: t.categoryId, status: t.status, operationType: t.operationType ?? null,
            card: t.creditCardMetadata ? { installment: t.creditCardMetadata.installmentNumber, total: t.creditCardMetadata.totalInstallments, billId: t.creditCardMetadata.billId ? 'sim' : null } : null,
          }));
        } catch (e) { acc.txError = String(e); }
        if (a.type === 'CREDIT') {
          try {
            const bills = await pluggyGet<Page<Any>>(`/bills?accountId=${a.id}`);
            acc.bills = bills.results.slice(0, 4).map((b: Any) => ({ dueDate: String(b.dueDate).slice(0, 10), total: b.totalAmount, min: b.minimumPaymentAmount }));
          } catch (e) { acc.billsError = String(e); }
        }
        entry.accounts.push(acc);
      }
      try {
        const inv = await pluggyGet<Page<Any>>(`/investments?itemId=${itemId}`);
        entry.investments = inv.results.map((i: Any) => ({ name: i.name, type: i.type, subtype: i.subtype, balance: i.balance, amount: i.amount, amountOriginal: i.amountOriginal, amountWithdrawal: i.amountWithdrawal, taxes: i.taxes, rate: i.rate, rateType: i.rateType, date: i.date, dueDate: i.dueDate }));
      } catch (e) { entry.investmentsError = String(e); }
    } catch (e) {
      entry.error = String(e);
    }
    out.items.push(entry);
  }
  return NextResponse.json(out);
}
