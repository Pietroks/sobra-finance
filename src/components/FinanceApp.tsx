'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, ListOrdered, Plus, RotateCcw, TrendingUp, User, X } from 'lucide-react';
import {
  ActiveTab,
  FinanceState,
  InvestmentItem,
  MarketRates,
  RecurringBill,
  Transaction,
  TransactionKind,
} from '../types/finance';
import { createId, dueDateISO, formatBRL, formatMonthLabel, getMonthKey, getTodayISO, shiftMonth } from '../lib/format';
import {
  computeFutureProjection,
  computeMonthlySummary,
  estimateVariableSpending,
  VariableSpendingEstimate,
  getMonthTransactions,
  getOverdueMandatory,
  isBillActiveForMonth,
} from '../lib/financeMath';
import { fetchMarketRates } from '../lib/bcbRates';
import { matchPlannedMovement } from '../lib/plannedMovement';
import { estimatePortfolioYield } from '../lib/investmentResearch';
import {
  computeFinancialHealth,
  futureInstallmentDebt,
  isCardCollateral,
  isGoalInvestment,
  mainReserveInvestment,
  weightedAppliedAt,
} from '../lib/health';
import { MonthSelector } from './MonthSelector';
import { HomeView } from './HomeView';
import { AuthScreen } from './AuthScreen';
import type { TransactionFilterMode } from './TransactionsView';
import type { InvestmentSubTab } from './InvestmentsView';

const TransactionsView = dynamic(
  () => import('./TransactionsView').then((m) => m.TransactionsView),
  { ssr: false }
);
const BillsView = dynamic(() => import('./BillsView').then((m) => m.BillsView), {
  ssr: false,
});
const InvestmentsView = dynamic(
  () => import('./InvestmentsView').then((m) => m.InvestmentsView),
  { ssr: false }
);
const SettingsView = dynamic(() => import('./SettingsView').then((m) => m.SettingsView), {
  ssr: false,
});
const QuickAddModal = dynamic(() => import('./QuickAddModal').then((m) => m.QuickAddModal), {
  ssr: false,
});

interface AuthUser {
  id: string;
  name: string;
  email: string;
  hasRecoveryCode?: boolean;
}

interface PendingUndo {
  label: string;
  undo: () => void;
}

const PRIVACY_STORAGE_KEY = 'sobra_hide_values_v1';

export function FinanceApp() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [state, setState] = useState<FinanceState | null>(null);
  const [monthKey, setMonthKey] = useState<string>(() => getMonthKey());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [movementsSubTab, setMovementsSubTab] = useState<'transactions' | 'bills'>('transactions');
  const [txFilter, setTxFilter] = useState<TransactionFilterMode>('all');
  const [investSubTab, setInvestSubTab] = useState<InvestmentSubTab>('suggestions');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddKind, setQuickAddKind] = useState<TransactionKind>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [hideValues, setHideValues] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<{ text: string; targetMonth?: string } | null>(null);
  const [busyPayIds, setBusyPayIds] = useState<Set<string>>(() => new Set());
  const [pendingUndo, setPendingUndo] = useState<PendingUndo | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [rates, setRates] = useState<MarketRates>({
    selic: 13.75,
    cdi: 13.65,
    ipca12m: 4.5,
    updatedAt: new Date().toISOString(),
    source: 'fallback',
  });

  function notifyError(message: string) {
    setErrorToast(message);
    setTimeout(() => setErrorToast((curr) => (curr === message ? null : curr)), 5000);
  }

  function notifyInfo(text: string, targetMonth?: string) {
    setInfoToast({ text, targetMonth });
    setTimeout(() => setInfoToast((curr) => (curr?.text === text ? null : curr)), 7000);
  }

  // A ação já foi gravada no servidor quando o "Desfazer" aparece: fechar o app não perde nada
  function offerUndo(entry: PendingUndo) {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setPendingUndo(entry);
    undoTimerRef.current = setTimeout(() => {
      undoTimerRef.current = null;
      setPendingUndo(null);
    }, 5000);
  }

  function handleUndo() {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    if (pendingUndo) {
      pendingUndo.undo();
      setPendingUndo(null);
    }
  }

  const loadFinanceData = useCallback(async () => {
    setLoadError(null);
    // As taxas vêm do Banco Central e podem demorar: não seguram a abertura do app
    void fetchMarketRates().then(setRates);
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!meRes.ok) throw new Error('server');
      const meData = await meRes.json();
      if (!meData?.user) {
        setUser(null);
        setState(null);
        return;
      }
      const finRes = await fetch('/api/finance', { cache: 'no-store' });
      if (!finRes.ok) throw new Error('server');
      setState((await finRes.json()) as FinanceState);
      setUser(meData.user);
    } catch (error) {
      setLoadError(
        error instanceof Error && error.message === 'server'
          ? 'O servidor não respondeu como esperado. Seus dados continuam salvos.'
          : 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'
      );
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    try {
      setHideValues(localStorage.getItem(PRIVACY_STORAGE_KEY) === '1');
    } catch {
      // ignore
    }
    loadFinanceData();

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [loadFinanceData]);

  function toggleHideValues() {
    setHideValues((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }

  const monthTransactions = useMemo(
    () => (state ? getMonthTransactions(state, monthKey) : []),
    [state, monthKey]
  );

  const summary = useMemo(
    () => (state ? computeMonthlySummary(state, monthKey, monthKey === getMonthKey()) : null),
    [state, monthKey]
  );

  const overdueItems = useMemo(
    () => (state && monthKey === getMonthKey() ? getOverdueMandatory(state, monthKey) : []),
    [state, monthKey]
  );

  // Média do que vai para gastos livres: sem isso, os meses futuros pareceriam sobrar mais
  const variableSpending = useMemo<VariableSpendingEstimate>(() => {
    if (!state) return { monthly: 0, source: 'none', months: 0 };
    // Com teto definido, a previsão usa o teto (é o plano do usuário), não a média
    if (state.variableBudget && state.variableBudget > 0) {
      return { monthly: state.variableBudget, source: 'budget', months: 0 };
    }
    return estimateVariableSpending(state, getTodayISO());
  }, [state]);

  // Busca no banco (Open Finance) os movimentos, a fatura e o saldo
  async function handleSyncBank(): Promise<string | null> {
    try {
      const res = await fetch('/api/bank/sync', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.error ?? 'Não foi possível sincronizar agora.';
      await loadFinanceData();
      const parts: string[] = [];
      if (data.created) parts.push(`${data.created} novo${data.created > 1 ? 's' : ''}`);
      if (data.linked) parts.push(`${data.linked} já lançado${data.linked > 1 ? 's' : ''} conferido${data.linked > 1 ? 's' : ''}`);
      if (data.billsPaid) parts.push(`${data.billsPaid} conta${data.billsPaid > 1 ? 's' : ''} marcada${data.billsPaid > 1 ? 's' : ''} como paga${data.billsPaid > 1 ? 's' : ''}`);
      if (data.faturaUpdated) parts.push('fatura atualizada');
      if (data.investmentsUpdated) parts.push(`${data.investmentsUpdated} investimento${data.investmentsUpdated > 1 ? 's' : ''} com o valor do banco`);
      const head = parts.length ? `Pronto: ${parts.join(', ')}.` : 'Tudo igual ao banco, nada novo.';
      const adj = Math.abs(data.balanceAdjust ?? 0) >= 0.01 ? ` Saldo ajustado em ${formatBRL(data.balanceAdjust)} para bater com o banco.` : '';
      return head + adj;
    } catch {
      return 'Sem conexão. Tente de novo.';
    }
  }

  // Liga uma aplicação do banco a um investimento do app e já sincroniza o valor
  async function handleLinkBankInvestment(bankId: string, investmentId: string | null): Promise<string | null> {
    try {
      const res = await fetch('/api/bank/investments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bankId, investmentId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return data.error ?? 'Não foi possível ligar o investimento.';
      }
      return await handleSyncBank();
    } catch {
      return 'Sem conexão. Tente de novo.';
    }
  }

  // Salva teto de gastos e/ou marca a conferência com o banco
  async function handleUpdateAccountPrefs(patch: {
    variableBudget?: number | null;
    bankChecked?: boolean;
  }): Promise<boolean> {
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setState((prev) =>
        prev
          ? {
              ...prev,
              variableBudget: data.variableBudget ?? null,
              lastBankCheckAt: data.lastBankCheckAt ?? prev.lastBankCheckAt ?? null,
            }
          : prev
      );
      return true;
    } catch {
      notifyError('Não foi possível salvar. Tente novamente.');
      return false;
    }
  }

  const futureProjection = useMemo(
    () =>
      state
        ? computeFutureProjection(state, monthKey, getMonthKey(), variableSpending.monthly)
        : null,
    [state, monthKey, variableSpending]
  );

  // Mesma projeção sem a estimativa de gastos do dia a dia: só o que está lançado (valor "certo")
  const futureProjectionCertain = useMemo(
    () => (state ? computeFutureProjection(state, monthKey, getMonthKey(), 0) : null),
    [state, monthKey]
  );

  // Resumo sempre ancorado no mês atual para a aba Investir (evita mudar meta ao navegar meses)
  const currentMonthSummary = useMemo(
    () => (state ? computeMonthlySummary(state, getMonthKey(), true) : null),
    [state]
  );

  // Base do plano de investimentos: média dos próximos 6 meses (o mês atual pode estar quase todo pago)
  const planBaseline = useMemo(() => {
    if (!state) return { mandatory: 0, surplus: 0, income: 0, incomeMandatory: 0 };
    const current = getMonthKey();
    let mandatorySum = 0;
    const mandatories: number[] = [];
    const incomes: number[] = [];
    for (let i = 1; i <= 6; i += 1) {
      const s = computeMonthlySummary(state, shiftMonth(current, i));
      mandatorySum += s.mandatoryTotal;
      const income = s.incomeReceived + s.incomePending;
      if (income > 0) {
        mandatories.push(s.mandatoryTotal);
        incomes.push(income);
      }
    }
    const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const income = avg(incomes);
    const incomeMandatory = avg(mandatories); // fixas só nos meses com renda
    return {
      mandatory: Number((mandatorySum / 6).toFixed(2)),
      surplus: Number((income > 0 ? income - incomeMandatory - variableSpending.monthly : 0).toFixed(2)),
      income: Number(income.toFixed(2)),
      incomeMandatory: Number(incomeMandatory.toFixed(2)),
    };
  }, [state, variableSpending]);

  // Índice de saúde financeira (usa os valores estimados de hoje dos investimentos)
  const health = useMemo(() => {
    if (!state || !currentMonthSummary) return null;
    const liquidReserve = state.investments
      .filter(
        (i) =>
          !isGoalInvestment(i) &&
          !isCardCollateral(i) &&
          (i.liquidity === 'imediata_d0' || i.liquidity === 'd1')
      )
      .reduce((s, i) => s + estimatePortfolioYield(i, rates).estimatedCurrentValue, 0);
    return computeFinancialHealth({
      liquidReserve,
      reserveBaseMandatory: planBaseline.mandatory || currentMonthSummary.mandatoryTotal,
      typicalMandatory: planBaseline.incomeMandatory,
      typicalVariable: variableSpending.monthly,
      typicalIncome: planBaseline.income,
      typicalSurplus: planBaseline.surplus,
      debtTotal: futureInstallmentDebt(state, getMonthKey()) + currentMonthSummary.overdueTotal,
    });
  }, [state, rates, planBaseline, currentMonthSummary, variableSpending]);

  const existingRuleIdsInMonth = useMemo(() => {
    return new Set(
      monthTransactions
        .map((t) => t.recurringRuleId)
        .filter((id): id is string => Boolean(id))
    );
  }, [monthTransactions]);

  const unmaterializedBillsInMonth = useMemo(() => {
    if (!state) return [];
    return state.recurringBills.filter(
      (b) => isBillActiveForMonth(b, monthKey) && !existingRuleIdsInMonth.has(b.id)
    );
  }, [state, monthKey, existingRuleIdsInMonth]);

  // Concilia "Quanto tem na conta hoje" calculando initialBalance automaticamente
  async function handleReconcileTodayBalance(targetTodayBalance: number) {
    if (!summary || !state) return;
    // O que já entrou/saiu desde o início de balanceMonth até hoje (meses anteriores + mês atual)
    const deltaAlreadyApplied =
      summary.initialBalance -
      state.initialBalance +
      summary.incomeReceived -
      summary.mandatoryPaid -
      summary.variablePaid +
      summary.transfersNet;
    const nextInitialBalance = Number((targetTodayBalance - deltaAlreadyApplied).toFixed(2));
    const previous = state.initialBalance;

    setState((prev) => (prev ? { ...prev, initialBalance: nextInitialBalance } : prev));
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initialBalance: nextInitialBalance }),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      setState((prev) => (prev ? { ...prev, initialBalance: previous } : prev));
      notifyError('Não foi possível conciliar o saldo. Alteração desfeita.');
    }
  }

  // Registra nos Movimentos o dinheiro que saiu da conta para um investimento (aporte, delta < 0)
  // ou que voltou dele para a conta (resgate, delta > 0). Não conta como gasto nem como renda.
  async function recordInvestmentMovement(delta: number, invName: string): Promise<string | null> {
    if (!Number.isFinite(delta) || delta === 0) return null;
    const today = getTodayISO();
    const amount = Number(Math.abs(delta).toFixed(2));

    // Se havia um resgate/aporte planejado neste mês, ele vira o lançamento real (sem duplicar)
    const match = matchPlannedMovement(
      state?.transactions ?? [],
      delta,
      invName,
      today.slice(0, 7)
    );
    if (match?.type === 'partial') {
      // Só parte do planejado foi feita: o restante continua planejado e o movimento é novo
      const reduced = await handleUpdateTransaction(match.tx.id, { amount: match.remaining });
      if (!reduced) return null;
    }
    const planned = match?.type === 'convert' ? match.tx : null;
    if (planned) {
      try {
        const res = await fetch(`/api/transactions/${planned.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            isPaid: true,
            amount,
            date: today,
            title: delta < 0 ? `Aporte: ${invName}` : `Resgate: ${invName}`,
          }),
        });
        if (!res.ok) throw new Error('failed');
        const updated = (await res.json()) as Transaction;
        setState((prev) =>
          prev
            ? { ...prev, transactions: prev.transactions.map((t) => (t.id === updated.id ? updated : t)) }
            : prev
        );
        return updated.id;
      } catch {
        // segue criando um lançamento novo
      }
    }
    const tx: Transaction = {
      id: createId('tx'),
      title: delta < 0 ? `Aporte: ${invName}` : `Resgate: ${invName}`,
      amount,
      kind: delta < 0 ? 'expense' : 'income',
      category: 'investimento',
      date: today,
      monthKey: today.slice(0, 7),
      frequency: 'daily',
      isMandatory: false,
      isPaid: true,
      notes: delta < 0 ? 'Saiu da conta para o investimento' : 'Voltou do investimento para a conta',
      source: 'manual',
    };
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: [tx] }),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      const created = data.transactions?.[0] as Transaction | undefined;
      if (!created) throw new Error('missing');
      setState((prev) => (prev ? { ...prev, transactions: [created, ...prev.transactions] } : prev));
      return created.id;
    } catch {
      notifyError('Investimento salvo, mas não foi possível registrar o movimento na conta.');
      return null;
    }
  }

  async function handleAdjustAccountBalance(delta: number, invName: string): Promise<boolean> {
    return (await recordInvestmentMovement(delta, invName)) !== null;
  }

  async function handleUpdateAccountName(accountName: string): Promise<boolean> {
    const previous = state?.accountName;
    setState((prev) => (prev ? { ...prev, accountName } : prev));
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName }),
      });
      if (!res.ok) throw new Error('failed');
      return true;
    } catch {
      if (previous !== undefined) {
        setState((prev) => (prev ? { ...prev, accountName: previous } : prev));
      }
      notifyError('Erro ao atualizar o nome da conta.');
      return false;
    }
  }

  async function handleSaveTransactions(
    txs: Transaction[],
    newRecurring?: RecurringBill
  ): Promise<boolean> {
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: txs, recurringBill: newRecurring }),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setState((prev) =>
        prev
          ? {
              ...prev,
              transactions: [...data.transactions, ...prev.transactions],
              recurringBills: data.recurringBill
                ? [data.recurringBill, ...prev.recurringBills]
                : prev.recurringBills,
            }
          : prev
      );

      // Se salvou parcelas ou lançamento em outro mês (ex: mês que vem), avisa com atalho 1-toque!
      const savedTxs = (data.transactions ?? []) as Transaction[];
      if (savedTxs.length > 0) {
        const months = Array.from(new Set(savedTxs.map((t) => t.monthKey))).sort();
        const firstMonth = months[0];
        if (savedTxs.length > 1 && savedTxs[0].frequency === 'installment') {
          const lastMonth = months[months.length - 1];
          notifyInfo(
            `${savedTxs.length} parcelas salvas (${formatMonthLabel(firstMonth)} → ${formatMonthLabel(lastMonth)})`,
            firstMonth !== monthKey ? firstMonth : undefined
          );
        } else if (firstMonth && firstMonth !== monthKey) {
          notifyInfo(`Lançamento salvo em ${formatMonthLabel(firstMonth)}`, firstMonth);
        }
      }
      return true;
    } catch {
      notifyError('Não foi possível salvar o lançamento.');
      return false;
    }
  }

  async function handleUpdateTransaction(
    id: string,
    patch: Partial<Transaction>,
    syncRecurring = false
  ): Promise<boolean> {
    const prevTxs = state?.transactions ?? [];
    const target = prevTxs.find((t) => t.id === id);
    setState((prev) =>
      prev
        ? {
            ...prev,
            transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
          }
        : prev
    );
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('failed');

      if (syncRecurring && target?.recurringRuleId) {
        const billPatch: Partial<RecurringBill> = {};
        if (typeof patch.title === 'string') billPatch.title = patch.title;
        if (typeof patch.amount === 'number') billPatch.amount = patch.amount;
        if (patch.category) billPatch.category = patch.category;
        if (typeof patch.date === 'string' && patch.date.length >= 10) {
          const parsedDay = Number(patch.date.slice(8, 10));
          if (Number.isFinite(parsedDay) && parsedDay >= 1 && parsedDay <= 31) {
            billPatch.dayOfMonth = parsedDay;
          }
        }
        if (Object.keys(billPatch).length > 0) {
          await handleUpdateBill(target.recurringRuleId, billPatch);
        }
      }
      return true;
    } catch {
      setState((prev) => (prev ? { ...prev, transactions: prevTxs } : prev));
      notifyError('Não foi possível atualizar o lançamento.');
      return false;
    }
  }

  async function handleTogglePaid(txId: string) {
    if (busyPayIds.has(txId)) return;
    const target = state?.transactions.find((t) => t.id === txId);
    if (!target) return;
    setBusyPayIds((prev) => new Set(prev).add(txId));
    const nextPaid = !target.isPaid;
    const ok = await handleUpdateTransaction(txId, { isPaid: nextPaid });
    setBusyPayIds((prev) => {
      const next = new Set(prev);
      next.delete(txId);
      return next;
    });
    if (ok && nextPaid && target.isMandatory) {
      offerUndo({
        label: `"${target.title}" marcada como paga`,
        undo: () => {
          void handleUpdateTransaction(txId, { isPaid: false });
        },
      });
    }
  }

  // Ajusta o valor exato de um lançamento pendente (ex: fatura fechada) e opcionalmente marca como pago
  async function handleAdjustPendingTx(
    txId: string,
    amount: number,
    isPaid: boolean
  ): Promise<boolean> {
    if (busyPayIds.has(txId)) return false;
    const target = state?.transactions.find((t) => t.id === txId);
    if (!target) return false;
    setBusyPayIds((prev) => new Set(prev).add(txId));
    const prevAmount = target.amount;
    const prevPaid = target.isPaid;
    const ok = await handleUpdateTransaction(txId, { amount, isPaid });
    setBusyPayIds((prev) => {
      const next = new Set(prev);
      next.delete(txId);
      return next;
    });
    if (ok && isPaid && !prevPaid) {
      offerUndo({
        label: `"${target.title}" marcada como paga`,
        undo: () => {
          void handleUpdateTransaction(txId, { amount: prevAmount, isPaid: false });
        },
      });
    }
    return ok;
  }

  // Materializa uma conta fixa neste mês com valor exato (ex: fatura do cartão fechada), sem alterar os próximos meses
  async function handleAdjustRecurringBillMonth(
    bill: RecurringBill,
    amount: number,
    isPaid: boolean,
    targetMonthKey: string = monthKey
  ): Promise<boolean> {
    if (busyPayIds.has(bill.id)) return false;
    setBusyPayIds((prev) => new Set(prev).add(bill.id));
    const tx: Transaction = {
      id: createId('tx'),
      title: bill.title,
      amount,
      kind: bill.kind,
      category: bill.category,
      date: dueDateISO(bill.dayOfMonth, targetMonthKey),
      monthKey: targetMonthKey,
      frequency: 'recurring',
      isMandatory: bill.isMandatory,
      isPaid,
      recurringRuleId: bill.id,
      source: 'manual',
    };
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: [tx] }),
      });
      if (res.status === 409) {
        // Já foi paga em outro aparelho: mostra o que está salvo em vez de lançar de novo
        await loadFinanceData();
        notifyInfo(`"${bill.title}" já estava lançada em ${formatMonthLabel(targetMonthKey)}.`);
        return true;
      }
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      const createdTx = data.transactions?.[0] as Transaction | undefined;
      if (!createdTx) return false;
      setState((prev) =>
        prev ? { ...prev, transactions: [createdTx, ...prev.transactions] } : prev
      );
      if (isPaid) {
        offerUndo({
          label: `"${bill.title}" marcada como paga`,
          undo: () => {
            setState((prev) =>
              prev
                ? { ...prev, transactions: prev.transactions.filter((t) => t.id !== createdTx.id) }
                : prev
            );
            fetch(`/api/transactions/${createdTx.id}`, { method: 'DELETE' })
              .then((r) => {
                if (!r.ok) throw new Error('failed');
              })
              .catch(() => {
                setState((prev) =>
                  prev ? { ...prev, transactions: [createdTx, ...prev.transactions] } : prev
                );
                notifyError('Não foi possível desfazer o pagamento. Tente novamente.');
              });
          },
          });
      }
      return true;
    } catch {
      notifyError('Não foi possível ajustar o valor deste mês.');
      return false;
    } finally {
      setBusyPayIds((prev) => {
        const next = new Set(prev);
        next.delete(bill.id);
        return next;
      });
    }
  }

  // Marca uma conta fixa ativa diretamente como paga na Home em 1 toque (com Desfazer + anti-duplo-toque)
  async function handlePayRecurringBill(bill: RecurringBill, targetMonthKey?: string) {
    await handleAdjustRecurringBillMonth(bill, bill.amount, true, targetMonthKey);
  }

  async function handleImportCsvTransactions(incoming: Transaction[]): Promise<boolean> {
    // Com o banco conectado, o período sincronizado já vem do banco: importar o CSV duplicaria
    const syncFrom = state?.bank?.configured ? state.bank.syncFrom : null;
    const rows = syncFrom ? incoming.filter((t) => t.date < syncFrom) : incoming;
    if (syncFrom && rows.length < incoming.length) {
      notifyInfo(
        `${incoming.length - rows.length} lançamento(s) a partir de ${syncFrom.slice(8, 10)}/${syncFrom.slice(5, 7)} foram ignorados: eles já vêm da sincronização com o banco.`
      );
    }
    return rows.length === 0 ? true : handleSaveTransactions(rows);
  }

  /** Exclui no servidor na hora e oferece desfazer, que recria o item com o mesmo id. */
  async function deleteWithUndo(opts: {
    url: string;
    label: string;
    removeLocal: () => void;
    restoreLocal: () => void;
    restoreRequest: { url: string; body: unknown };
    failMessage: string;
  }) {
    opts.removeLocal();
    try {
      const res = await fetch(opts.url, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
    } catch {
      opts.restoreLocal();
      notifyError(opts.failMessage);
      return;
    }
    offerUndo({
      label: opts.label,
      undo: () => {
        opts.restoreLocal();
        fetch(opts.restoreRequest.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts.restoreRequest.body),
        })
          .then((r) => {
            if (!r.ok) throw new Error('failed');
          })
          .catch(() => {
            opts.removeLocal();
            notifyError('Não foi possível desfazer. Tente novamente.');
          });
      },
    });
  }

  function handleDeleteTx(txId: string) {
    const target = state?.transactions.find((t) => t.id === txId);
    if (!target) return;
    void deleteWithUndo({
      url: `/api/transactions/${txId}`,
      label: `"${target.title}" removido`,
      removeLocal: () =>
        setState((prev) =>
          prev ? { ...prev, transactions: prev.transactions.filter((t) => t.id !== txId) } : prev
        ),
      restoreLocal: () =>
        setState((prev) =>
          prev ? { ...prev, transactions: [target, ...prev.transactions] } : prev
        ),
      restoreRequest: {
        url: '/api/transactions',
        body: { transactions: [{ ...target, restoreId: target.id }] },
      },
      failMessage: 'Não foi possível excluir o lançamento no servidor.',
    });
  }

  async function handleAddBill(bill: RecurringBill): Promise<boolean> {
    try {
      const res = await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bill),
      });
      if (!res.ok) throw new Error('failed');
      const created = (await res.json()) as RecurringBill;
      setState((prev) =>
        prev ? { ...prev, recurringBills: [created, ...prev.recurringBills] } : prev
      );
      return true;
    } catch {
      notifyError('Erro ao salvar conta fixa.');
      return false;
    }
  }

  async function handleUpdateBill(id: string, patch: Partial<RecurringBill>): Promise<boolean> {
    const prevBills = state?.recurringBills ?? [];
    const prevTxs = state?.transactions ?? [];
    const existingBill = prevBills.find((b) => b.id === id);
    const mergedBill = existingBill ? { ...existingBill, ...patch } : null;

    setState((prev) => {
      if (!prev) return prev;
      const nextBills = prev.recurringBills.map((b) => (b.id === id ? { ...b, ...patch } : b));
      const nextTxs = mergedBill
        ? prev.transactions
            .filter((t) => {
              if (t.recurringRuleId !== id || t.isPaid) return true;
              if (mergedBill.startMonth && t.monthKey < mergedBill.startMonth) return false;
              if (mergedBill.endMonth && t.monthKey > mergedBill.endMonth) return false;
              return true;
            })
            .map((t) => {
              if (t.recurringRuleId !== id || t.isPaid) return t;
              const nextDate =
                typeof patch.dayOfMonth === 'number'
                  ? dueDateISO(patch.dayOfMonth, t.monthKey)
                  : t.date;
              return {
                ...t,
                title: mergedBill.title,
                amount: mergedBill.amount,
                category: mergedBill.category,
                date: nextDate,
              };
            })
        : prev.transactions;
      return { ...prev, recurringBills: nextBills, transactions: nextTxs };
    });
    try {
      const res = await fetch(`/api/bills/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('failed');
      return true;
    } catch {
      setState((prev) =>
        prev ? { ...prev, recurringBills: prevBills, transactions: prevTxs } : prev
      );
      notifyError('Não foi possível atualizar a conta fixa.');
      return false;
    }
  }

  async function handleToggleBillActive(id: string) {
    const target = state?.recurringBills.find((b) => b.id === id);
    if (!target) return;
    await handleUpdateBill(id, { active: !target.active });
  }

  function handleDeleteBill(id: string) {
    const target = state?.recurringBills.find((b) => b.id === id);
    if (!target) return;
    void deleteWithUndo({
      url: `/api/bills/${id}`,
      label: `Conta fixa "${target.title}" removida`,
      removeLocal: () =>
        setState((prev) =>
          prev ? { ...prev, recurringBills: prev.recurringBills.filter((b) => b.id !== id) } : prev
        ),
      restoreLocal: () =>
        setState((prev) =>
          prev ? { ...prev, recurringBills: [target, ...prev.recurringBills] } : prev
        ),
      restoreRequest: { url: '/api/bills', body: { ...target, restoreId: target.id } },
      failMessage: 'Não foi possível excluir a conta fixa.',
    });
  }

  async function handleDepositGoal(inv: InvestmentItem, amount: number) {
    if (busyPayIds.has(inv.id) || amount <= 0) return;
    setBusyPayIds((prev) => new Set(prev).add(inv.id));
    const today = getTodayISO();
    const txDate = today.startsWith(monthKey) ? today : `${monthKey}-10`;
    const tx: Transaction = {
      id: createId('tx'),
      title: `Cofrinho: ${inv.name}`,
      amount,
      kind: 'expense',
      category: 'investimento', // transferência para o cofrinho: não é gasto livre
      date: txDate,
      monthKey,
      frequency: 'monthly',
      isMandatory: false,
      isPaid: true,
      notes: `cofrinho:${inv.id}`,
      source: 'manual',
    };
    const prevInvested = inv.amountInvested;
    const prevCurrent = estimatePortfolioYield(inv, rates).estimatedCurrentValue;
    const nextInvested = Number((prevInvested + amount).toFixed(2));
    const nextCurrent = Number((prevCurrent + amount).toFixed(2));

    try {
      const txRes = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: [tx] }),
      });
      if (!txRes.ok) throw new Error('tx_failed');
      const txData = await txRes.json();
      const createdTx = txData.transactions?.[0] as Transaction | undefined;
      if (!createdTx) throw new Error('tx_missing');

      const invOk = await handleUpdateInvestment(inv.id, {
        amountInvested: nextInvested,
        currentValue: nextCurrent,
        startDate: today,
        appliedAt: weightedAppliedAt(inv.appliedAt || inv.startDate || today, prevCurrent, amount, today),
      });
      if (!invOk) {
        await fetch(`/api/transactions/${createdTx.id}`, { method: 'DELETE' }).catch(() => {});
        throw new Error('inv_failed');
      }

      setState((prev) =>
        prev ? { ...prev, transactions: [createdTx, ...prev.transactions] } : prev
      );

      offerUndo({
        label: `+${formatBRL(amount)} guardados em "${inv.name}"`,
        undo: () => {
          setState((prev) =>
            prev
              ? { ...prev, transactions: prev.transactions.filter((t) => t.id !== createdTx.id) }
              : prev
          );
          void fetch(`/api/transactions/${createdTx.id}`, { method: 'DELETE' }).catch(() => {});
          void handleUpdateInvestment(inv.id, {
            amountInvested: prevInvested,
            currentValue: prevCurrent,
            appliedAt: inv.appliedAt || inv.startDate,
          });
        },
      });
    } catch {
      notifyError('Não foi possível registrar o depósito no cofrinho.');
    } finally {
      setBusyPayIds((prev) => {
        const next = new Set(prev);
        next.delete(inv.id);
        return next;
      });
    }
  }

  // Pague-se primeiro / dinheiro extra: aporta na reserva principal e registra a saída da conta
  async function handleSaveToReserve(amount: number): Promise<boolean> {
    if (!state || !Number.isFinite(amount) || amount <= 0) return false;
    const inv = mainReserveInvestment(state.investments);
    if (!inv) {
      notifyError('Cadastre o investimento da sua reserva na Carteira primeiro.');
      return false;
    }
    const today = getTodayISO();
    const est = estimatePortfolioYield(inv, rates).estimatedCurrentValue;
    const ok = await handleUpdateInvestment(inv.id, {
      amountInvested: Number((inv.amountInvested + amount).toFixed(2)),
      currentValue: Number((est + amount).toFixed(2)),
      startDate: today,
      appliedAt: weightedAppliedAt(inv.appliedAt || inv.startDate || today, est, amount, today),
    });
    if (!ok) return false;
    const txId = await recordInvestmentMovement(-amount, inv.name);
    if (txId) notifyInfo(`${formatBRL(amount)} guardados em ${inv.name}`);
    return Boolean(txId);
  }

  async function handleAddInvestment(item: InvestmentItem): Promise<boolean> {
    try {
      const res = await fetch('/api/investments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      if (!res.ok) throw new Error('failed');
      const created = (await res.json()) as InvestmentItem;
      setState((prev) =>
        prev ? { ...prev, investments: [created, ...prev.investments] } : prev
      );
      return true;
    } catch {
      notifyError('Não foi possível registrar o investimento.');
      return false;
    }
  }

  async function handleUpdateInvestment(
    id: string,
    patch: Partial<InvestmentItem>
  ): Promise<boolean> {
    const prevInvs = state?.investments ?? [];
    setState((prev) =>
      prev
        ? {
            ...prev,
            investments: prev.investments.map((i) => (i.id === id ? { ...i, ...patch } : i)),
          }
        : prev
    );
    try {
      const res = await fetch(`/api/investments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('failed');
      return true;
    } catch {
      setState((prev) => (prev ? { ...prev, investments: prevInvs } : prev));
      notifyError('Não foi possível atualizar o investimento.');
      return false;
    }
  }

  // Resgate total: o servidor tira o investimento e lança a entrada na conta numa operação só
  async function handleRedeemInvestment(
    id: string,
    amount: number,
    toAccount: boolean
  ): Promise<boolean> {
    const target = state?.investments.find((i) => i.id === id);
    if (!state || !target) return false;
    const today = getTodayISO();
    const planned = toAccount
      ? (matchPlannedMovement(state.transactions, amount, target.name, today.slice(0, 7))?.tx ?? null)
      : null;

    let movement: Transaction | null;
    try {
      const res = await fetch(`/api/investments/${id}/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, toAccount, date: today, plannedId: planned?.id }),
      });
      if (!res.ok) throw new Error('failed');
      movement = ((await res.json()) as { movement: Transaction | null }).movement;
    } catch {
      return false;
    }

    setState((prev) =>
      prev
        ? {
            ...prev,
            investments: prev.investments.filter((i) => i.id !== id),
            transactions: movement
              ? [movement, ...prev.transactions.filter((t) => t.id !== movement.id)]
              : prev.transactions,
          }
        : prev
    );

    offerUndo({
      label: toAccount
        ? `"${target.name}" resgatado: +${formatBRL(amount)} na conta`
        : `"${target.name}" resgatado e removido da carteira`,
      undo: () => {
        fetch('/api/investments/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            investment: target,
            movementId: movement?.id,
            previousMovement: planned,
          }),
        })
          .then((r) => {
            if (!r.ok) throw new Error('failed');
            setState((prev) =>
              prev
                ? {
                    ...prev,
                    investments: [target, ...prev.investments],
                    transactions: [
                      ...(planned ? [planned] : []),
                      ...prev.transactions.filter((t) => t.id !== movement?.id),
                    ],
                  }
                : prev
            );
          })
          .catch(() => notifyError('Não foi possível desfazer o resgate. Tente novamente.'));
      },
    });
    return true;
  }

  function handleDeleteInvestment(id: string) {
    const target = state?.investments.find((i) => i.id === id);
    if (!target) return;
    void deleteWithUndo({
      url: `/api/investments/${id}`,
      label: `"${target.name}" removido da carteira`,
      removeLocal: () =>
        setState((prev) =>
          prev ? { ...prev, investments: prev.investments.filter((i) => i.id !== id) } : prev
        ),
      restoreLocal: () =>
        setState((prev) =>
          prev ? { ...prev, investments: [target, ...prev.investments] } : prev
        ),
      restoreRequest: { url: '/api/investments', body: { ...target, restoreId: target.id } },
      failMessage: 'Não foi possível excluir o investimento.',
    });
  }

  async function handleLogout() {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = null;
    setPendingUndo(null);
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setState(null);
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-obsidian text-sm font-semibold text-ink-secondary">
        Carregando Sobra...
      </div>
    );
  }

  if (loadError && !state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-5 text-center">
        <div
          role="alert"
          className="w-full max-w-sm space-y-4 rounded-3xl border border-hairline bg-surface p-6"
        >
          <p className="text-base font-bold text-ink">Não foi possível carregar seus dados</p>
          <p className="text-xs leading-relaxed text-ink-secondary">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setCheckingAuth(true);
              void loadFinanceData();
            }}
            className="h-12 w-full rounded-full bg-mint text-sm font-bold text-obsidian"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={loadFinanceData} />;
  }

  if (!state || !summary) return null;

  return (
    <div className="min-h-screen bg-obsidian text-ink">
      <MonthSelector
        monthKey={monthKey}
        onChangeMonth={setMonthKey}
        hideValues={hideValues}
        onToggleHideValues={toggleHideValues}
        hideMonthPicker={activeTab === 'settings' || activeTab === 'investments'}
      />

      {(errorToast || loadError) && (
        <div
          role="alert"
          className="mx-auto mt-3 flex max-w-md items-center justify-between gap-2 px-5"
        >
          <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-coral/35 bg-coral/10 px-3.5 py-2 text-xs font-semibold text-coral">
            <span>{errorToast || loadError}</span>
            <button
              type="button"
              onClick={() => {
                setErrorToast(null);
                setLoadError(null);
              }}
              className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-coral/15"
              aria-label="Fechar aviso de erro"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {infoToast && (
        <div
          role="status"
          className="mx-auto mt-3 flex max-w-md items-center justify-between gap-2 px-4"
        >
          <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-mint/35 bg-mint/10 px-3.5 py-2.5 text-xs font-semibold text-mint">
            <span className="min-w-0">{infoToast.text}</span>
            {infoToast.targetMonth && (
              <button
                type="button"
                onClick={() => {
                  if (infoToast.targetMonth) setMonthKey(infoToast.targetMonth);
                  setInfoToast(null);
                }}
                className="h-9 shrink-0 whitespace-nowrap rounded-full bg-mint px-3 text-[11px] font-bold text-obsidian"
              >
                Ver {formatMonthLabel(infoToast.targetMonth)}
              </button>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-md px-4 pt-4">
        {activeTab === 'home' && (
          <HomeView
            state={state}
            health={health}
            onSaveToReserve={handleSaveToReserve}
            summary={summary}
            futureProjection={futureProjection}
            futureProjectionCertain={futureProjectionCertain}
            onUpdateAccountPrefs={handleUpdateAccountPrefs}
            onSyncBank={handleSyncBank}
            onLinkBankInvestment={handleLinkBankInvestment}
            onSetCategory={(id, category) => handleUpdateTransaction(id, { category, needsReview: false })}
            onUpdateInvestment={handleUpdateInvestment}
            estimateInvestment={(inv) => estimatePortfolioYield(inv, rates).estimatedCurrentValue}
            variableSpending={variableSpending}
            monthTransactions={monthTransactions}
            overdueItems={overdueItems}
            existingRuleIdsInMonth={existingRuleIdsInMonth}
            isCurrentMonth={monthKey === getMonthKey()}
            hideValues={hideValues}
            busyPayIds={busyPayIds}
            onGoToCurrentMonth={() => setMonthKey(getMonthKey())}
            onReconcileTodayBalance={handleReconcileTodayBalance}
            onTogglePaid={handleTogglePaid}
            onPayRecurringBill={handlePayRecurringBill}
            onAdjustPendingTx={handleAdjustPendingTx}
            onAdjustRecurringBillMonth={handleAdjustRecurringBillMonth}
            onDepositGoal={handleDepositGoal}
            onGoToPortfolio={() => {
              setInvestSubTab('portfolio');
              setActiveTab('investments');
            }}
            onOpenQuickAdd={(kind) => {
              setEditingTx(null);
              setQuickAddKind(kind);
              setQuickAddOpen(true);
            }}
            onGoToInvestSimulator={() => {
              setInvestSubTab('simulator');
              setActiveTab('investments');
            }}
            onGoToBills={() => {
              setMovementsSubTab('bills');
              setActiveTab('movements');
            }}
            onGoToVariableExpenses={() => {
              setTxFilter('variable');
              setMovementsSubTab('transactions');
              setActiveTab('movements');
            }}
          />
        )}

        {activeTab === 'movements' && (
          <div className="space-y-4 pb-28">
            <div
              role="tablist"
              aria-label="Tipo de movimento"
              className="grid grid-cols-2 gap-1 rounded-full border border-hairline bg-surface p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={movementsSubTab === 'transactions'}
                onClick={() => setMovementsSubTab('transactions')}
                className={`h-11 rounded-full text-xs font-bold transition ${
                  movementsSubTab === 'transactions'
                    ? 'bg-ink text-obsidian'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Lançamentos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={movementsSubTab === 'bills'}
                onClick={() => setMovementsSubTab('bills')}
                className={`h-11 rounded-full text-xs font-bold transition ${
                  movementsSubTab === 'bills'
                    ? 'bg-ink text-obsidian'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Contas fixas
              </button>
            </div>

            {movementsSubTab === 'transactions' ? (
              <TransactionsView
                transactions={monthTransactions}
                allTransactions={state.transactions}
                hasCardBill={state.recurringBills.some((b) => b.active && b.category === 'cartao')}
                unmaterializedBills={unmaterializedBillsInMonth}
                monthKey={monthKey}
                initialFilter={txFilter}
                hideValues={hideValues}
                onTogglePaid={handleTogglePaid}
                onPayRecurringBill={handlePayRecurringBill}
                onManageBills={() => setMovementsSubTab('bills')}
                onEdit={(tx) => {
                  setEditingTx(tx);
                  setQuickAddKind(tx.kind);
                  setQuickAddOpen(true);
                }}
                onDelete={handleDeleteTx}
                onImportTransactions={handleImportCsvTransactions}
              />
            ) : (
              <BillsView
                bills={state.recurringBills}
                allTransactions={state.transactions}
                monthKey={monthKey}
                existingRuleIdsInMonth={existingRuleIdsInMonth}
                hideValues={hideValues}
                busyPayIds={busyPayIds}
                onAddBill={handleAddBill}
                onUpdateBill={handleUpdateBill}
                onToggleBillActive={handleToggleBillActive}
                onDeleteBill={handleDeleteBill}
                onTogglePaid={handleTogglePaid}
                onJumpToMonth={(targetMonth) => {
                  setMonthKey(targetMonth);
                  setMovementsSubTab('transactions');
                }}
              />
            )}
          </div>
        )}

        {activeTab === 'investments' && currentMonthSummary && (
          <InvestmentsView
            investments={state.investments}
            rates={rates}
            monthlyMandatoryExpenses={planBaseline.mandatory || currentMonthSummary.mandatoryTotal}
            typicalMonthlySurplus={planBaseline.surplus}
            freeSurplusThisMonth={currentMonthSummary.availableAfterMandatory}
            initialSubTab={investSubTab}
            hideValues={hideValues}
            onAddInvestment={handleAddInvestment}
            onUpdateInvestment={handleUpdateInvestment}
            onAdjustAccountBalance={handleAdjustAccountBalance}
            onRedeemInvestment={handleRedeemInvestment}
            onDeleteInvestment={handleDeleteInvestment}
            onRefreshRates={async () => {
              const next = await fetchMarketRates();
              setRates(next);
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            state={state}
            user={user}
            onUpdateAccountName={handleUpdateAccountName}
            onLogout={handleLogout}
            onRestored={loadFinanceData}
            onAccountDeleted={() => {
              setUser(null);
              setState(null);
            }}
          />
        )}
      </main>

      {/* Toast "Desfazer" para exclusões (5s) */}
      {pendingUndo && (
        <div
          role="status"
          className="fixed bottom-24 left-0 right-0 z-40 mx-auto max-w-md px-5"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-hairline-strong bg-surface-elevated px-4 py-2.5 shadow-2xl">
            <span className="truncate text-xs font-semibold text-ink">{pendingUndo.label}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-mint px-3.5 text-xs font-bold text-obsidian"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Desfazer
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-hairline bg-obsidian/95 backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-1 pt-2">
          <button
            type="button"
            aria-current={activeTab === 'home' ? 'page' : undefined}
            onClick={() => setActiveTab('home')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 whitespace-nowrap text-[10px] font-semibold transition sm:text-[11px] ${
              activeTab === 'home' ? 'text-ink' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Home className={`h-5 w-5 ${activeTab === 'home' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
            <span>Início</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'home' ? 'bg-mint' : 'bg-transparent'
              }`}
            />
          </button>

          <button
            type="button"
            aria-current={activeTab === 'movements' ? 'page' : undefined}
            onClick={() => {
              setTxFilter('all');
              setActiveTab('movements');
            }}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 whitespace-nowrap text-[10px] font-semibold transition sm:text-[11px] ${
              activeTab === 'movements' ? 'text-ink' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <ListOrdered
              className={`h-5 w-5 ${activeTab === 'movements' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`}
            />
            <span>Movimentos</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'movements' ? 'bg-mint' : 'bg-transparent'
              }`}
            />
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setQuickAddKind('expense');
                setQuickAddOpen(true);
              }}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-mint text-obsidian transition hover:brightness-105 active:scale-95"
              aria-label="Novo lançamento"
            >
              <Plus className="h-6 w-6 stroke-[2.6]" />
            </button>
          </div>

          <button
            type="button"
            aria-current={activeTab === 'investments' ? 'page' : undefined}
            onClick={() => {
              setInvestSubTab('suggestions');
              setActiveTab('investments');
            }}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 whitespace-nowrap text-[10px] font-semibold transition sm:text-[11px] ${
              activeTab === 'investments' ? 'text-ink' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <TrendingUp
              className={`h-5 w-5 ${
                activeTab === 'investments' ? 'stroke-[2.3]' : 'stroke-[1.8]'
              }`}
            />
            <span>Investir</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'investments' ? 'bg-mint' : 'bg-transparent'
              }`}
            />
          </button>

          <button
            type="button"
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            onClick={() => setActiveTab('settings')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 whitespace-nowrap text-[10px] font-semibold transition sm:text-[11px] ${
              activeTab === 'settings' ? 'text-ink' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <User
              className={`h-5 w-5 ${activeTab === 'settings' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`}
            />
            <span>Conta</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'settings' ? 'bg-mint' : 'bg-transparent'
              }`}
            />
          </button>
        </div>
      </nav>

      {quickAddOpen && (
        <QuickAddModal
          open={quickAddOpen}
          defaultKind={quickAddKind}
          editingTransaction={editingTx}
          monthKey={monthKey}
          onClose={() => {
            setQuickAddOpen(false);
            setEditingTx(null);
          }}
          onSaveTransactions={handleSaveTransactions}
          onUpdateTransaction={handleUpdateTransaction}
        />
      )}
    </div>
  );
}
