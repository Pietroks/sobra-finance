// Sincronização com o banco (Open Finance via Pluggy).
// Regras:
// - Movimentos da conta corrente a partir de bankSyncFrom entram no app, sem duplicar o que o usuário já lançou.
// - Lançamento manual parecido (mesmo valor, data próxima) é ligado ao do banco e mantém título/categoria do usuário.
// - Contas fixas (academia, internet, fatura...) são marcadas como pagas quando o pagamento aparece no banco.
// - Compras do cartão de crédito NÃO viram gasto (o gasto é a fatura); elas só atualizam o valor da fatura.
// - No fim, o saldo do app é ajustado para ficar igual ao do banco.
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { pluggyConfigured, pluggyGet, pluggyItemIds, refreshItem } from '@/lib/pluggy';
import { addDays, todayInBrazil } from '@/lib/push';
import { dueDateISO } from '@/lib/format';
import type { BankSnapshot, ExpenseCategory } from '@/types/finance';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

export interface BankTx {
  id: string;
  date: string; // YYYY-MM-DD (horário de Brasília)
  description: string;
  amount: number; // positivo = entrou, negativo = saiu
  category: string | null;
}

export interface SyncResult {
  created: number;
  linked: number;
  billsPaid: number;
  faturaUpdated: boolean;
  balanceAdjust: number;
  toReview: number;
  accountBalance: number;
  investmentsUpdated: number;
  newBankInvestments: number; // aplicações novas no banco que ainda não foram ligadas
  bankRefreshed: boolean; // o banco mandou dados de agora (senão, os da última atualização diária)
  bankDataAt: string | null; // quando o banco gerou os dados usados
  pendingInBank: number; // lançamentos seus mais novos que o dado do banco (ainda não aparecem lá)
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function brDate(iso: string): string {
  // Data sem horário (meia-noite UTC) já é o dia certo: converter para Brasília jogaria para o dia anterior
  if (/T00:00:00(\.000)?Z$/.test(iso)) return iso.slice(0, 10);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return new Date(d.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.abs((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 864e5);
}

const CATEGORY_RULES: [RegExp, ExpenseCategory][] = [
  [/credit card payment/i, 'cartao'],
  [/invest|fixed income|mutual fund|proceeds|savings/i, 'investimento'],
  [/grocer|supermarket|food|eating|restaurant|bakery|bar|snack/i, 'alimentacao'],
  [/gas station|fuel|parking|transport|taxi|ride|toll|vehicle|automotive/i, 'transporte'],
  [/streaming|subscription/i, 'assinaturas'],
  [/telecom|electricity|water|internet|utilit|phone/i, 'contas'],
  [/pharmac|drugstore|health|hospital|clinic|dent|doctor|gym|fitness/i, 'saude'],
  [/education|school|universit|course|book/i, 'educacao'],
  [/rent|housing|condominium/i, 'moradia'],
  [/leisure|entertainment|gaming|tickets|cinema|travel|hotel|airline|clothing|shopping/i, 'lazer'],
];

export function mapCategory(pluggyCategory: string | null, amount: number): { category: ExpenseCategory; review: boolean } {
  const c = pluggyCategory ?? '';
  if (amount > 0) {
    if (/salary|payroll/i.test(c)) return { category: 'salario', review: false };
    if (/invest|fixed income|mutual fund|proceeds/i.test(c)) return { category: 'investimento', review: false };
    return { category: 'renda_extra', review: false };
  }
  for (const [re, cat] of CATEGORY_RULES) if (re.test(c)) return { category: cat, review: false };
  return { category: 'outros', review: true };
}

export function prettyTitle(description: string): string {
  const d = description.trim().replace(/\s+/g, ' ');
  if (/^DEBITO DE CARTAO$/i.test(d)) return 'Compra no débito';
  if (/^PGTO FAT CARTAO/i.test(d)) return 'Pagamento da fatura';
  if (/^APLICACAO DE CDB/i.test(d)) return 'Aplicação em CDB';
  if (/^RESGATE/i.test(d)) return 'Resgate de investimento';
  if (d === d.toUpperCase()) return d.charAt(0) + d.slice(1).toLowerCase();
  return d;
}

const isGenericDebit = (t: BankTx) => /^DEBITO DE CARTAO$/i.test(t.description.trim());

async function fetchAllTx(accountId: string, from: string): Promise<BankTx[]> {
  const out: BankTx[] = [];
  let path: string | null = `/v2/transactions?accountId=${accountId}&dateFrom=${from}`;
  for (let i = 0; path && i < 20; i++) {
    const page: { results: Any[]; next?: string | null } = await pluggyGet(path);
    for (const t of page.results) {
      const signed = t.type === 'DEBIT' ? -Math.abs(t.amount) : Math.abs(t.amount);
      out.push({ id: t.id, date: brDate(t.date), description: String(t.description ?? ''), amount: r2(signed), category: t.category ?? null });
    }
    const next: string | null | undefined = page.next;
    if (!next) break;
    path = next.startsWith('http') ? next.replace('https://api.pluggy.ai', '') : `/v2/transactions?accountId=${accountId}&dateFrom=${from}&after=${encodeURIComponent(next)}`;
  }
  return out;
}

export async function syncBank(userId: string, options: { refresh?: boolean } = {}): Promise<SyncResult> {
  if (!pluggyConfigured()) throw new Error('Pluggy não configurado');
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { transactions: true, recurringBills: true },
  });
  if (!user) throw new Error('Usuário não encontrado');

  const today = todayInBrazil();
  // Primeira sincronização: começa no dia da última conferência (até ali o app já batia com o banco)
  const syncFrom =
    user.bankSyncFrom ?? (user.lastBankCheckAt ? brDate(user.lastBankCheckAt.toISOString()) : today);
  const fetchFrom = addDays(syncFrom, -2);

  const result0 = { bankRefreshed: false };
  const snapshot: BankSnapshot = { accountBalance: 0, cards: [], investments: [], itemUpdatedAt: null, itemStatus: null };
  const bankTxs: BankTx[] = [];

  for (const itemId of pluggyItemIds()) {
    // Sincronização pelo botão: pede ao banco os dados de agora
    if (options.refresh) {
      const r = await refreshItem(itemId);
      result0.bankRefreshed = result0.bankRefreshed || r.refreshed;
    }
    const item = await pluggyGet<Any>(`/items/${itemId}`);
    snapshot.itemUpdatedAt = item.lastUpdatedAt ?? null;
    snapshot.itemStatus = item.status ?? null;
    const accounts = await pluggyGet<{ results: Any[] }>(`/accounts?itemId=${itemId}`);
    for (const a of accounts.results) {
      if (a.type === 'BANK') {
        snapshot.accountBalance = r2(snapshot.accountBalance + Number(a.balance ?? 0));
        bankTxs.push(...(await fetchAllTx(a.id, fetchFrom)));
      } else if (a.type === 'CREDIT') {
        const cd = a.creditData ?? {};
        let closedBill: { dueDate: string; total: number } | null = null;
        try {
          const bills = await pluggyGet<{ results: Any[] }>(`/bills?accountId=${a.id}`);
          const upcoming = bills.results
            .map((b: Any) => ({ dueDate: brDate(b.dueDate), total: r2(Number(b.totalAmount ?? 0)) }))
            .filter((b) => b.dueDate >= today)
            .sort((x, y) => (x.dueDate < y.dueDate ? -1 : 1));
          closedBill = upcoming[0] ?? null;
        } catch {
          closedBill = null;
        }
        let recent: BankSnapshot['cards'][number]['recent'] = [];
        try {
          const ctx = await fetchAllTx(a.id, addDays(today, -45));
          recent = ctx
            .sort((x, y) => (x.date < y.date ? 1 : -1))
            .slice(0, 60)
            .map((t) => ({
              date: t.date,
              title: prettyTitle(t.description),
              amount: r2(-t.amount),
              category: mapCategory(t.category, -Math.abs(t.amount)).category,
            }));
        } catch {
          recent = [];
        }
        snapshot.cards.push({
          used: r2(Number(a.balance ?? 0)),
          limit: r2(Number(cd.creditLimit ?? 0)),
          available: r2(Number(cd.availableCreditLimit ?? 0)),
          closedBill,
          recent,
        });
      }
    }
    try {
      const inv = await pluggyGet<{ results: Any[] }>(`/investments?itemId=${itemId}`);
      for (const i of inv.results) {
        snapshot.investments.push({
          id: String(i.id),
          dueDate: i.dueDate ? brDate(String(i.dueDate)) : null,
          name: String(i.name ?? '').trim(),
          type: String(i.subtype ?? i.type ?? ''),
          net: r2(Number(i.amountWithdrawal ?? i.balance ?? 0)),
          gross: r2(Number(i.amount ?? i.balance ?? 0)),
          applied: i.amountOriginal != null ? r2(Number(i.amountOriginal)) : null,
          rate: i.rate != null ? Number(i.rate) : null,
        });
      }
    } catch {
      /* investimentos são opcionais */
    }
  }

  // ---------- Conciliação dos movimentos da conta ----------
  const ignored = new Set(user.bankIgnoredIds ?? []);
  const known = new Set(user.transactions.map((t) => t.bankTxId).filter(Boolean) as string[]);
  const pool = user.transactions.filter((t) => !t.bankTxId); // lançamentos ainda não ligados ao banco
  const usedIds = new Set<string>();
  const materialized = new Set(user.transactions.filter((t) => t.recurringRuleId).map((t) => `${t.recurringRuleId}|${t.monthKey}`));

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  const result: SyncResult = { created: 0, linked: 0, billsPaid: 0, faturaUpdated: false, balanceAdjust: 0, toReview: 0, accountBalance: snapshot.accountBalance, investmentsUpdated: 0, newBankInvestments: 0, bankRefreshed: result0.bankRefreshed, bankDataAt: snapshot.itemUpdatedAt ?? null, pendingInBank: 0 };

  const fresh = bankTxs
    .filter((t) => t.date >= syncFrom && !known.has(t.id) && !ignored.has(t.id) && t.amount !== 0)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  for (const bt of fresh) {
    const kind = bt.amount > 0 ? 'income' : 'expense';
    const amount = Math.abs(bt.amount);
    const mapped = mapCategory(bt.category, bt.amount);
    const isCardPayment = mapped.category === 'cartao' || /PGTO FAT CARTAO/i.test(bt.description);
    const isInvestment = mapped.category === 'investimento' || /CDB|APLICACAO|RESGATE/i.test(bt.description);

    // Só lançamentos perto da janela sincronizada: os mais antigos já batiam com o banco
    const candidates = pool.filter((t) => !usedIds.has(t.id) && t.kind === kind && t.date >= addDays(syncFrom, -3));
    const score = (t: (typeof pool)[number]) => daysBetween(t.date, bt.date);
    const pick = (list: typeof candidates) => list.sort((a, b) => score(a) - score(b))[0];

    // 1) mesmo valor, até 3 dias de diferença (lançamento manual ou conta já lançada)
    let match = pick(candidates.filter((t) => Math.abs(t.amount - amount) < 0.01 && score(t) <= 3));
    // 2) previsto não pago com valor que costuma variar (fatura, resgate planejado, salário): até 7 dias.
    //    Gastos comuns só ligam com valor exato (passo 1), para não marcar a conta errada como paga.
    if (!match && (isCardPayment || isInvestment || kind === 'income')) {
      match = pick(
        candidates.filter(
          (t) =>
            !t.isPaid &&
            score(t) <= 7 &&
            (isCardPayment ? t.category === 'cartao' : isInvestment ? t.category === 'investimento' : Math.abs(t.amount - amount) <= Math.max(2, t.amount * 0.1))
        )
      );
    }
    // 3) lançamento manual com pequena diferença de valor (erro de digitação), até 1 dia
    if (!match) {
      match = pick(candidates.filter((t) => t.isPaid && score(t) <= 1 && Math.abs(t.amount - amount) <= Math.max(2, amount * 0.03)));
    }

    if (match) {
      usedIds.add(match.id);
      const data: Prisma.TransactionUpdateInput = { bankTxId: bt.id, isPaid: true };
      if (Math.abs(match.amount - amount) >= 0.01) data.amount = amount;
      if (!match.isPaid) {
        data.date = bt.date;
        data.monthKey = bt.date.slice(0, 7);
        result.billsPaid += 1;
      } else {
        result.linked += 1;
      }
      ops.push(prisma.transaction.update({ where: { id: match.id }, data }));
      continue;
    }

    // 4) conta fixa ainda não lançada no mês (ex.: academia): cria já ligada à conta fixa
    const monthKey = bt.date.slice(0, 7);
    const bill = user.recurringBills.find(
      (b) =>
        b.active &&
        b.kind === kind &&
        (!b.startMonth || monthKey >= b.startMonth) &&
        (!b.endMonth || monthKey <= b.endMonth) &&
        !materialized.has(`${b.id}|${monthKey}`) &&
        daysBetween(dueDateISO(b.dayOfMonth, monthKey), bt.date) <= 6 &&
        (isCardPayment ? b.category === 'cartao' : Math.abs(b.amount - amount) < 0.01)
    );
    if (bill) {
      materialized.add(`${bill.id}|${monthKey}`);
      ops.push(
        prisma.transaction.create({
          data: {
            userId, title: bill.title, amount, kind, category: bill.category, date: bt.date, monthKey,
            frequency: 'recurring', isMandatory: bill.isMandatory, isPaid: true, recurringRuleId: bill.id,
            source: 'pluggy', bankTxId: bt.id,
          },
        })
      );
      result.billsPaid += 1;
      continue;
    }

    // 5) novo movimento
    const review = kind === 'expense' && !isInvestment && !isCardPayment && (mapped.review || isGenericDebit(bt));
    if (review) result.toReview += 1;
    ops.push(
      prisma.transaction.create({
        data: {
          userId,
          title: prettyTitle(bt.description),
          amount,
          kind,
          category: isInvestment ? 'investimento' : isCardPayment ? 'cartao' : mapped.category,
          date: bt.date,
          monthKey,
          frequency: 'daily',
          isMandatory: isCardPayment,
          isPaid: true,
          source: 'pluggy',
          bankTxId: bt.id,
          needsReview: review,
        },
      })
    );
    result.created += 1;
  }

  if (ops.length) await prisma.$transaction(ops);

  // ---------- Fatura do cartão: valor real na conta fixa da fatura ----------
  const card = snapshot.cards[0];
  if (card) {
    const after = await prisma.transaction.findMany({
      where: { userId, category: 'cartao', isPaid: false, date: { gte: addDays(today, -5) } },
      orderBy: { date: 'asc' },
    });
    const target = after[0];
    if (target) {
      // Fatura já fechada e do mesmo mês: valor exato. Fatura ainda aberta: só sobe se já passou do previsto
      // (no começo do ciclo o total usado é pequeno e não pode baixar a previsão).
      const closed = card.closedBill && card.closedBill.dueDate.slice(0, 7) === target.monthKey ? card.closedBill.total : null;
      const value = closed ?? (card.used > target.amount ? card.used : null);
      if (value !== null && value > 0 && Math.abs(target.amount - value) >= 0.01) {
        await prisma.transaction.update({ where: { id: target.id }, data: { amount: value } });
        result.faturaUpdated = true;
      }
    }
  }

  // ---------- Investimentos ligados: valor líquido igual ao do banco ----------
  // Só mexe nos itens que o usuário ligou a investimentos do banco; o resto continua como estava.
  if (snapshot.investments.length > 0) {
    const byId = new Map(snapshot.investments.map((i) => [i.id, i]));
    const appInvestments = await prisma.investment.findMany({ where: { userId } });
    const linkedIds = new Set(appInvestments.flatMap((i) => i.bankInvestmentIds));
    const bankDataAt = snapshot.itemUpdatedAt ? new Date(snapshot.itemUpdatedAt) : new Date();
    const asOf = snapshot.itemUpdatedAt ? brDate(snapshot.itemUpdatedAt) : today;

    // Aportes/resgates feitos pelo app ("Aporte: Nome", "Resgate: Nome", "Cofrinho: Nome") nos últimos 20 dias
    const movements = await prisma.transaction.findMany({
      where: { userId, category: 'investimento', date: { gte: addDays(today, -20) }, OR: [{ title: { startsWith: 'Aporte: ' } }, { title: { startsWith: 'Resgate: ' } }, { title: { startsWith: 'Cofrinho: ' } }] },
      select: { id: true, title: true, amount: true, kind: true, createdAt: true },
    });
    const movementInvestment = (title: string) => {
      const name = title.replace(/^(Aporte|Resgate|Cofrinho): /, '').trim().toLowerCase();
      const found = appInvestments.filter((i) => i.name.trim().toLowerCase() === name);
      return found.length === 1 ? found[0] : null;
    };

    // Aplicação nova no banco: liga sozinha ao investimento que recebeu um aporte do mesmo valor no app
    const usedMovements = new Set<string>();
    for (const b of snapshot.investments) {
      if (b.net <= 0 || linkedIds.has(b.id) || b.applied == null) continue;
      const mov = movements.find(
        (m) => m.kind === 'expense' && m.title.startsWith('Aporte: ') && !usedMovements.has(m.id) && Math.abs(m.amount - (b.applied as number)) < 0.01
      );
      const target = mov ? movementInvestment(mov.title) : null;
      if (!mov || !target) {
        result.newBankInvestments += 1; // fica "sem ligar" para o usuário escolher
        continue;
      }
      usedMovements.add(mov.id);
      linkedIds.add(b.id);
      target.bankInvestmentIds = [...target.bankInvestmentIds, b.id];
      await prisma.investment.update({ where: { id: target.id }, data: { bankInvestmentIds: target.bankInvestmentIds } });
    }

    for (const inv of appInvestments) {
      if (inv.bankInvestmentIds.length === 0) continue;
      const parts = inv.bankInvestmentIds.map((id) => byId.get(id)).filter(Boolean) as BankSnapshot['investments'];
      if (parts.length === 0) continue; // ids sumiram do banco: não zera o investimento por engano
      // Aporte/resgate lançado no app depois do último dado do banco: espera o banco mostrar, senão desfaria o lançamento
      const pending = movements.some((m) => m.createdAt > bankDataAt && movementInvestment(m.title)?.id === inv.id);
      if (pending) continue;
      const net = r2(parts.reduce((s, p) => s + p.net, 0));
      // A base do rendimento estimado é o dia em que o banco informou o valor (a Pluggy atualiza 1x por dia)
      if (Math.abs(net - inv.currentValue) >= 0.01 || inv.startDate !== asOf) {
        await prisma.investment.update({ where: { id: inv.id }, data: { currentValue: net, startDate: asOf } });
        result.investmentsUpdated += 1;
      }
    }
  }

  // ---------- Saldo: o app passa a mostrar exatamente o saldo do banco ----------
  const fresh2 = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      initialBalance: true,
      balanceMonth: true,
      transactions: { select: { amount: true, kind: true, isPaid: true, monthKey: true, bankTxId: true, createdAt: true } },
    },
  });
  if (fresh2) {
    const bm = fresh2.balanceMonth ?? today.slice(0, 7);
    const signed = (t: { kind: string; amount: number }) => (t.kind === 'income' ? t.amount : -t.amount);
    const paid = fresh2.transactions.filter((t) => t.isPaid && t.monthKey >= bm);
    // Lançado por você depois do último dado do banco e ainda não visto lá: o saldo do banco ainda não inclui
    const bankDataAt = snapshot.itemUpdatedAt ? new Date(snapshot.itemUpdatedAt) : new Date();
    const notYetInBank = paid.filter((t) => !t.bankTxId && t.createdAt > bankDataAt);
    result.pendingInBank = notYetInBank.length;
    const appBalance = fresh2.initialBalance + paid.reduce((acc, t) => acc + signed(t), 0);
    const pendingNet = notYetInBank.reduce((acc, t) => acc + signed(t), 0);
    // Compara com o banco sem os pendentes, para não "desfazer" o que você acabou de lançar
    const diff = r2(snapshot.accountBalance - (appBalance - pendingNet));
    if (Math.abs(diff) >= 0.01) {
      await prisma.user.update({ where: { id: userId }, data: { initialBalance: r2(fresh2.initialBalance + diff) } });
      result.balanceAdjust = diff;
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      bankSyncFrom: syncFrom,
      bankLastSyncAt: new Date(),
      lastBankCheckAt: new Date(),
      bankSnapshot: snapshot as unknown as Prisma.InputJsonValue,
    },
  });

  return result;
}
