'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Home,
  ListOrdered,
  Plus,
  Settings,
  TrendingUp,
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
      <div className="flex min-h-screen items-center justify-center bg-[#090d16] text-sm font-semibold text-slate-400">
        Carregando Sobra...
      </div>
    );
  }

  if (!user || !state || !summary) {
    return <AuthScreen onAuthenticated={loadFinanceData} />;
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      <MonthSelector
        monthKey={monthKey}
        onChangeMonth={setMonthKey}
        accountName={state.accountName}
      />

      <main className="mx-auto max-w-lg px-4 pt-4">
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
            onGoToBills={() => setActiveTab('bills')}
          />
        )}

        {activeTab === 'transactions' && (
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
        )}

        {activeTab === 'bills' && (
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

      <button
        type="button"
        onClick={() => {
          setQuickAddKind('expense');
          setQuickAddOpen(true);
        }}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-xl shadow-emerald-500/30 transition hover:bg-emerald-400 active:scale-95 sm:right-[calc(50%-240px)]"
        aria-label="Novo lançamento rápido"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>

      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-[#090d16]/95 backdrop-blur-xl safe-bottom">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pt-2">
          {(
            [
              ['home', 'Início', Home],
              ['transactions', 'Gastos', ListOrdered],
              ['bills', 'Fixas', CalendarClock],
              ['investments', 'Investir', TrendingUp],
              ['settings', 'Ajustes', Settings],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span>{label}</span>
              </button>
            );
          })}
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
