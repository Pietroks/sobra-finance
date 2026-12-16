'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Home,
  ListOrdered,
  Plus,
  TrendingUp,
  User,
} from 'lucide-react';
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
import { TransactionsView } from './TransactionsView';
import { BillsView } from './BillsView';
import { InvestmentsView } from './InvestmentsView';
import { SettingsView } from './SettingsView';
import { QuickAddModal } from './QuickAddModal';
import { AuthScreen } from './AuthScreen';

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
  const [rates, setRates] = useState<MarketRates>({
    selic: 13.75,
    cdi: 13.65,
    ipca12m: 4.5,
    updatedAt: new Date().toISOString(),
    source: 'fallback',
  });

  const loadFinanceData = useCallback(async () => {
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
    }
    setCheckingAuth(false);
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
    await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initialBalance: nextBalance }),
    });
    setState((prev) => (prev ? { ...prev, initialBalance: nextBalance } : prev));
  }

  async function handleUpdateAccountName(accountName: string) {
    await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountName }),
    });
    setState((prev) => (prev ? { ...prev, accountName } : prev));
  }

  async function handleSaveTransactions(txs: Transaction[], newRecurring?: RecurringBill) {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactions: txs, recurringBill: newRecurring }),
    });
    if (res.ok) {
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

    await fetch(`/api/transactions/${txId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPaid: nextPaid }),
    });
  }

  async function handleDeleteTx(txId: string) {
    setState((prev) =>
      prev
        ? { ...prev, transactions: prev.transactions.filter((t) => t.id !== txId) }
        : prev
    );
    await fetch(`/api/transactions/${txId}`, { method: 'DELETE' });
  }

  async function handleAddBill(bill: RecurringBill) {
    const res = await fetch('/api/bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bill),
    });
    if (res.ok) {
      const created = (await res.json()) as RecurringBill;
      setState((prev) =>
        prev ? { ...prev, recurringBills: [created, ...prev.recurringBills] } : prev
      );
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

    await fetch(`/api/bills/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: nextActive }),
    });
  }

  async function handleDeleteBill(id: string) {
    setState((prev) =>
      prev
        ? { ...prev, recurringBills: prev.recurringBills.filter((b) => b.id !== id) }
        : prev
    );
    await fetch(`/api/bills/${id}`, { method: 'DELETE' });
  }

  async function handleMaterializeMonthBills() {
    const res = await fetch('/api/bills/materialize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ monthKey }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.transactions) && data.transactions.length > 0) {
        setState((prev) =>
          prev ? { ...prev, transactions: [...data.transactions, ...prev.transactions] } : prev
        );
      }
    }
  }

  async function handleAddInvestment(item: InvestmentItem) {
    const res = await fetch('/api/investments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (res.ok) {
      const created = (await res.json()) as InvestmentItem;
      setState((prev) =>
        prev ? { ...prev, investments: [created, ...prev.investments] } : prev
      );
    }
  }

  async function handleDeleteInvestment(id: string) {
    setState((prev) =>
      prev ? { ...prev, investments: prev.investments.filter((i) => i.id !== id) } : prev
    );
    await fetch(`/api/investments/${id}`, { method: 'DELETE' });
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setState(null);
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060709] text-sm font-semibold text-[#8A94A6]">
        Carregando Sobra...
      </div>
    );
  }

  if (!user || !state || !summary) {
    return <AuthScreen onAuthenticated={loadFinanceData} />;
  }

  return (
    <div className="min-h-screen bg-[#060709] text-[#F8FAFC]">
      <MonthSelector monthKey={monthKey} onChangeMonth={setMonthKey} />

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
            <div className="grid grid-cols-2 gap-1 rounded-full border border-[#1F2430] bg-[#0D0F14] p-1">
              <button
                type="button"
                onClick={() => setMovementsSubTab('transactions')}
                className={`h-9 rounded-full text-xs font-bold transition ${
                  movementsSubTab === 'transactions'
                    ? 'bg-[#F8FAFC] text-[#060709]'
                    : 'text-[#8A94A6] hover:text-[#F8FAFC]'
                }`}
              >
                Lançamentos
              </button>
              <button
                type="button"
                onClick={() => setMovementsSubTab('bills')}
                className={`h-9 rounded-full text-xs font-bold transition ${
                  movementsSubTab === 'bills'
                    ? 'bg-[#F8FAFC] text-[#060709]'
                    : 'text-[#8A94A6] hover:text-[#F8FAFC]'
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

      {/* Navegação Inferior Integrada com Botão + Central */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#1F2430] bg-[#060709]/95 backdrop-blur-md safe-bottom"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
              activeTab === 'home' ? 'text-[#F8FAFC]' : 'text-[#8A94A6] hover:text-[#F8FAFC]'
            }`}
          >
            <Home className={`h-5 w-5 ${activeTab === 'home' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
            <span>Início</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'home' ? 'bg-[#2CE5A7]' : 'bg-transparent'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('movements')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
              activeTab === 'movements' ? 'text-[#F8FAFC]' : 'text-[#8A94A6] hover:text-[#F8FAFC]'
            }`}
          >
            <ListOrdered
              className={`h-5 w-5 ${activeTab === 'movements' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`}
            />
            <span>Movimentos</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'movements' ? 'bg-[#2CE5A7]' : 'bg-transparent'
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
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2CE5A7] text-[#060709] transition hover:brightness-105 active:scale-95"
              aria-label="Novo lançamento"
            >
              <Plus className="h-6 w-6 stroke-[2.6]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('investments')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
              activeTab === 'investments' ? 'text-[#F8FAFC]' : 'text-[#8A94A6] hover:text-[#F8FAFC]'
            }`}
          >
            <TrendingUp
              className={`h-5 w-5 ${activeTab === 'investments' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`}
            />
            <span>Investir</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'investments' ? 'bg-[#2CE5A7]' : 'bg-transparent'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
              activeTab === 'settings' ? 'text-[#F8FAFC]' : 'text-[#8A94A6] hover:text-[#F8FAFC]'
            }`}
          >
            <User
              className={`h-5 w-5 ${activeTab === 'settings' ? 'stroke-[2.3]' : 'stroke-[1.8]'}`}
            />
            <span>Conta</span>
            <span
              className={`h-1 w-1 rounded-full ${
                activeTab === 'settings' ? 'bg-[#2CE5A7]' : 'bg-transparent'
              }`}
            />
          </button>
        </div>
      </nav>

      <QuickAddModal
        open={quickAddOpen}
        defaultKind={quickAddKind}
        monthKey={monthKey}
        onClose={() => setQuickAddOpen(false)}
        onSaveTransactions={handleSaveTransactions}
      />
    </div>
  );
}
