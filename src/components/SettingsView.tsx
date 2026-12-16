'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  Download,
  LogOut,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { FinanceState } from '../types/finance';

interface SettingsViewProps {
  state: FinanceState;
  user: { name: string; email: string };
  onUpdateAccountName: (name: string) => Promise<boolean>;
  onLogout: () => Promise<void>;
}

export function SettingsView({
  state,
  user,
  onUpdateAccountName,
  onLogout,
}: SettingsViewProps) {
  const [accountName, setAccountName] = useState(state.accountName);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setAccountName(state.accountName);
  }, [state.accountName]);

  function showToast(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sobra-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4 pb-28">
      <h1 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary">
        Conta e preferências
      </h1>

      {statusMsg && (
        <div
          role="status"
          className="rounded-2xl border border-mint/30 bg-mint/10 px-4 py-3 text-xs font-semibold text-mint"
        >
          {statusMsg}
        </div>
      )}

      <section className="rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-mint">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{user.name}</p>
              <p className="truncate text-xs text-ink-secondary">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-coral/30 bg-coral/10 px-4 text-xs font-bold text-coral hover:bg-coral/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-hairline bg-surface p-4">
        <label htmlFor="settings-account-name" className="block text-sm font-bold text-ink">
          Conta bancária principal
        </label>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await onUpdateAccountName(accountName.trim() || 'C6 Bank');
            if (ok) showToast('Nome da conta atualizado!');
          }}
          className="flex gap-2"
        >
          <input
            id="settings-account-name"
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink focus:border-mint focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 shrink-0 rounded-full bg-mint px-5 text-xs font-bold text-obsidian"
          >
            Salvar
          </button>
        </form>
      </section>

      <section className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
        <div className="space-y-1.5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-mint" />
              <h2 className="text-sm font-bold text-ink">Sincronização na nuvem</h2>
            </div>
            <span className="rounded-full bg-mint/15 px-2.5 py-0.5 text-[10px] font-bold text-mint">
              Ativa
            </span>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Seus lançamentos, contas fixas e investimentos ficam salvos automaticamente na sua conta
            para acessar de qualquer aparelho.
          </p>
        </div>

        <div className="space-y-1.5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-bill" />
              <h2 className="text-sm font-bold text-ink">Importação do banco (C6 e outros)</h2>
            </div>
            <span className="rounded-full bg-amber-bill/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-bill">
              Via CSV
            </span>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Exporte o extrato ou fatura em CSV pelo app do seu banco e importe na aba{' '}
            <strong className="text-ink">Movimentos</strong>. Conexão bancária automática pelo Open
            Finance chegará em breve.
          </p>
        </div>

        <div className="space-y-1.5 p-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-ink-secondary" />
            <h2 className="text-sm font-bold text-ink">Instalar como App no Celular</h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            <strong className="text-ink">Android:</strong> Menu (⋮) → <em>Instalar app</em>.{' '}
            <strong className="text-ink">iPhone:</strong> Compartilhar (↑) →{' '}
            <em>Adicionar à Tela de Início</em>.
          </p>
        </div>
      </section>

      <button
        type="button"
        onClick={handleExportJson}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-hairline bg-surface text-xs font-bold text-ink hover:bg-surface-elevated"
      >
        <Download className="h-4 w-4 text-mint" />
        Baixar cópia dos meus dados (JSON)
      </button>
    </div>
  );
}
