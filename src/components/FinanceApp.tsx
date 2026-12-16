'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Home, ListOrdered, Plus, TrendingUp, User, X } from 'lucide-react';
import {
  ActiveTab,
  FinanceState,
  InvestmentItem,
  MarketRates,
  RecurringBill,
  Transaction,
  TransactionKind,
} from '../types/finance';
import { getMonthKey } from '../lib/format';
import { computeMonthlySummary, getMonthTransactions } from '../lib/financeMath';
import { fetchMarketRates } from '../lib/bcbRates';
import { MonthSelector } from './MonthSelector';
import { HomeView } from './HomeView';
import { AuthScreen } from './AuthScreen';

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
}

export function FinanceApp() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [state, setState] = useState<FinanceState | null>(null);
  const [monthKey, setMonthKey] = useState<string>(() => getMonthKey());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [movementsSubTab, setMovementsSubTab] = useState<'transactions' | 'bills'>('transactions');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddKind, setQuickAddKind] = useState<TransactionKind>('expense');
  const [errorToast, setErrorToast] = useState<string | null>(null);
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

  const loadFinanceData = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      const meData = await meRes.json();
      if (!meData?.user) {
        setUser(null);
        setState(null);
        setCheckingAuth(false);
        return;
      }

      setUser(meData.user);
      const finRes = await fetch('/api/finance', { cache: 'no-store' });
      if (finRes.ok) {
        const finData = (await finRes.json()) as FinanceState;
        setState(finData);
      } else {
        notifyError('Não foi possível carregar seus dados financeiros.');
      }
    } catch {
      notifyError('Sem conexão com o servidor. Tente novamente.');
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    loadFinanceData();
    fetchMarketRates().then(setRates);

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [loadFinanceData]);

  const monthTransactions = useMemo(
    () => (state ? getMonthTransactions(state, monthKey) : []),
    [state, monthKey]
  );

  const summary = useMemo(
    () => (state ? computeMonthlySummary(state, monthKey) : null),
    [state, monthKey]
  );

  const existingRuleIdsInMonth = useMemo(() => {
    return new Set(
      monthTransactions
        .map((t) => t.recurringRuleId)
        .filter((id): id is string => Boolean(id))
    );
  }, [monthTransactions]);

  async function handleUpdateBalance(nextBalance: number) {
    const previous = state?.initialBalance;
    setState((prev) => (prev ? { ...prev, initialBalance: nextBalance } : prev));
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initialBalance: nextBalance }),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      if (previous !== undefined) {
        setState((prev) => (prev ? { ...prev, initialBalance: previous } : prev));
      }
      notifyError('Não foi possível salvar o saldo. Alteração desfeita.');
    }
  }

  async function handleUpdateAccountName(accountName: string) {
    const previous = state?.accountName;
    setState((prev) => (prev ? { ...prev, accountName } : prev));
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountName }),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      if (previous !== undefined) {
        setState((prev) => (prev ? { ...prev, accountName: previous } : prev));
      }
      notifyError('Erro ao atualizar o nome da conta.');
    }
  }

  async function handleSaveTransactions(txs: Transaction[], newRecurring?: RecurringBill) {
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
    } catch {
      notifyError('Não foi possível salvar o lançamento. Verifique sua conexão.');
    }
  }

  async function handleTogglePaid(txId: string) {
    const target = state?.transactions.find((t) => t.id === txId);
    if (!target) return;
    const nextPaid = !target.isPaid;

    setState((prev) =>
      prev
        ? {
            ...prev,
            transactions: prev.transactions.map((t) =>
              t.id === txId ? { ...t, isPaid: nextPaid } : t
            ),
          }
        : prev
    );

    try {
      const res = await fetch(`/api/transactions/${txId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPaid: nextPaid }),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      setState((prev) =>
        prev
          ? {
              ...prev,
              transactions: prev.transactions.map((t) =>
                t.id === txId ? { ...t, isPaid: target.isPaid } : t
              ),
            }
          : prev
      );
      notifyError('Falha ao atualizar status de pagamento. Alteração desfeita.');
    }
  }

  async function handleDeleteTx(txId: string) {
    const prevTxs = state?.transactions ?? [];
    setState((prev) =>
      prev ? { ...prev, transactions: prev.transactions.filter((t) => t.id !== txId) } : prev
    );
    try {
      const res = await fetch(`/api/transactions/${txId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
    } catch {
      setState((prev) => (prev ? { ...prev, transactions: prevTxs } : prev));
      notifyError('Não foi possível excluir o lançamento.');
    }
  }

  async function handleAddBill(bill: RecurringBill) {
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
    } catch {
      notifyError('Erro ao salvar conta fixa.');
    }
  }

  async function handleToggleBillActive(id: string) {
    const target = state?.recurringBills.find((b) => b.id === id);
    if (!target) return;
    const nextActive = !target.active;

    setState((prev) =>
      prev
        ? {
            ...prev,
            recurringBills: prev.recurringBills.map((b) =>
              b.id === id ? { ...b, active: nextActive } : b
            ),
          }
        : prev
    );

    try {
      const res = await fetch(`/api/bills/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive }),
      });
      if (!res.ok) throw new Error('failed');
    } catch {
      setState((prev) =>
        prev
          ? {
              ...prev,
              recurringBills: prev.recurringBills.map((b) =>
                b.id === id ? { ...b, active: target.active } : b
              ),
            }
          : prev
      );
      notifyError('Não foi possível alterar a conta fixa.');
    }
  }

  async function handleDeleteBill(id: string) {
    const prevBills = state?.recurringBills ?? [];
    setState((prev) =>
      prev
        ? { ...prev, recurringBills: prev.recurringBills.filter((b) => b.id !== id) }
        : prev
    );
    try {
      const res = await fetch(`/api/bills/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
    } catch {
      setState((prev) => (prev ? { ...prev, recurringBills: prevBills } : prev));
      notifyError('Não foi possível excluir a conta fixa.');
    }
  }

  async function handleMaterializeMonthBills() {
    try {
      const res = await fetch('/api/bills/materialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthKey }),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      if (Array.isArray(data.transactions) && data.transactions.length > 0) {
        setState((prev) =>
          prev ? { ...prev, transactions: [...data.transactions, ...prev.transactions] } : prev
        );
      }
    } catch {
      notifyError('Erro ao lançar contas fixas deste mês.');
    }
  }

  async function handleAddInvestment(item: InvestmentItem) {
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
    } catch {
      notifyError('Não foi possível registrar o investimento.');
    }
  }

  async function handleDeleteInvestment(id: string) {
    const prevInvs = state?.investments ?? [];
    setState((prev) =>
      prev ? { ...prev, investments: prev.investments.filter((i) => i.id !== id) } : prev
    );
    try {
      const res = await fetch(`/api/investments/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
    } catch {
      setState((prev) => (prev ? { ...prev, investments: prevInvs } : prev));
      notifyError('Não foi possível excluir o investimento.');
    }
  }

  async function handleLogout() {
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

  if (!user || !state || !summary) {
    return <AuthScreen onAuthenticated={loadFinanceData} />;
  }

  return (
    <div className="min-h-screen bg-obsidian text-ink">
      <MonthSelector monthKey={monthKey} onChangeMonth={setMonthKey} />

      {errorToast && (
        <div
          role="alert"
          className="mx-auto mt-3 flex max-w-md items-center justify-between gap-2 px-5"
        >
          <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-coral/35 bg-coral/10 px-3.5 py-2.5 text-xs font-semibold text-coral">
            <span>{errorToast}</span>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="flex h-11 w-11 -mr-2 items-center justify-center rounded-full hover:bg-coral/15"
              aria-label="Fechar aviso de erro"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-md px-5 pt-5">
        {activeTab === 'home' && (
          <HomeView
            state={state}
            summary={summary}
            monthTransactions={monthTransactions}
            onUpdateInitialBalance={handleUpdateBalance}
            onTogglePaid={handleTogglePaid}
            onOpenQuickAdd={(kind) => {
              setQuickAddKind(kind);
              setQuickAddOpen(true);
            }}
            onGoToInvestments={() => setActiveTab('investments')}
            onGoToBills={() => {
              setMovementsSubTab('bills');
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
                onTogglePaid={handleTogglePaid}
                onDelete={handleDeleteTx}
                onImportTransactions={(txs) => handleSaveTransactions(txs)}
                onOpenQuickAdd={() => {
                  setQuickAddKind('expense');
                  setQuickAddOpen(true);
                }}
              />
            ) : (
              <BillsView
                bills={state.recurringBills}
                monthKey={monthKey}
                existingRuleIdsInMonth={existingRuleIdsInMonth}
                onAddBill={handleAddBill}
                onToggleBillActive={handleToggleBillActive}
                onDeleteBill={handleDeleteBill}
                onMaterializeMonthBills={handleMaterializeMonthBills}
              />
            )}
          </div>
        )}

        {activeTab === 'investments' && (
          <InvestmentsView
            investments={state.investments}
            rates={rates}
            monthlyMandatoryExpenses={summary.mandatoryTotal}
            freeSurplusThisMonth={summary.projectedEndOfMonth}
            onAddInvestment={handleAddInvestment}
            onDeleteInvestment={handleDeleteInvestment}
            onRefreshRates={() => fetchMarketRates().then(setRates)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            state={state}
            user={user}
            onUpdateAccountName={handleUpdateAccountName}
            onLogout={handleLogout}
          />
        )}
      </main>

      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-hairline bg-obsidian/95 backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 pt-2">
          <button
            type="button"
            aria-current={activeTab === 'home' ? 'page' : undefined}
            onClick={() => setActiveTab('home')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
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
            onClick={() => setActiveTab('movements')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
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
            onClick={() => setActiveTab('investments')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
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
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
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
          monthKey={monthKey}
          onClose={() => setQuickAddOpen(false)}
          onSaveTransactions={handleSaveTransactions}
        />
      )}
    </div>
  );
}
