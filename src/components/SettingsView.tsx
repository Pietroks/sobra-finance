'use client';

import { useState } from 'react';
import {
  Building2,
  Database,
  Download,
  LogOut,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { FinanceState } from '../types/finance';

interface SettingsViewProps {
  state: FinanceState;
  user: { name: string; email: string };
  onUpdateAccountName: (name: string) => Promise<void>;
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
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A94A6]">
        Conta e preferências
      </h2>

      {statusMsg && (
        <div className="rounded-2xl border border-[#2CE5A7]/30 bg-[#2CE5A7]/10 px-4 py-3 text-xs font-semibold text-[#2CE5A7]">
          {statusMsg}
        </div>
      )}

      {/* Perfil */}
      <section className="rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#1F2430] bg-[#14171F] text-[#2CE5A7]">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#F8FAFC]">{user.name}</p>
              <p className="text-xs text-[#8A94A6]">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-10 items-center gap-1.5 rounded-full border border-[#F26D6D]/30 bg-[#F26D6D]/10 px-3.5 text-xs font-bold text-[#F26D6D] hover:bg-[#F26D6D]/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </section>

      {/* Conta Principal */}
      <section className="space-y-3 rounded-2xl border border-[#1F2430] bg-[#0D0F14] p-4">
        <h3 className="text-sm font-bold text-[#F8FAFC]">Conta principal</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
          />
          <button
            type="button"
            onClick={async () => {
              await onUpdateAccountName(accountName.trim() || 'C6 Bank');
              showToast('Nome da conta atualizado!');
            }}
            className="h-11 shrink-0 rounded-full bg-[#2CE5A7] px-5 text-xs font-bold text-[#060709]"
          >
            Salvar
          </button>
        </div>
      </section>

      {/* Informações do sistema */}
      <section className="divide-y divide-[#1F2430] overflow-hidden rounded-2xl border border-[#1F2430] bg-[#0D0F14]">
        <div className="space-y-1.5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2CE5A7]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">Backend Next.js + Neon Postgres</h3>
            </div>
            <span className="rounded-full bg-[#2CE5A7]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#2CE5A7]">
              Ativo
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#8A94A6]">
            Dados salvos no seu próprio backend Next.js em PostgreSQL (Neon) com sessão por cookie HttpOnly.
          </p>
        </div>

        <div className="space-y-1.5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#F5B942]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">C6 Bank (Open Finance)</h3>
            </div>
            <span className="rounded-full bg-[#F5B942]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#F5B942]">
              Manual + CSV
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#8A94A6]">
            Importe seu extrato CSV em <strong className="text-[#F8FAFC]">Movimentos</strong>. Estrutura pronta para Open Finance via Meu Pluggy na Fase 2.
          </p>
        </div>

        <div className="space-y-1.5 p-4">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#8A94A6]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Instalar como App no Celular</h3>
          </div>
          <p className="text-xs leading-relaxed text-[#8A94A6]">
            <strong className="text-[#F8FAFC]">Android:</strong> Menu (⋮) → <em>Instalar app</em>.{' '}
            <strong className="text-[#F8FAFC]">iPhone:</strong> Compartilhar (↑) → <em>Adicionar à Tela de Início</em>.
          </p>
        </div>
      </section>

      <button
        type="button"
        onClick={handleExportJson}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#1F2430] bg-[#0D0F14] text-xs font-bold text-[#F8FAFC] hover:bg-[#14171F]"
      >
        <Download className="h-4 w-4 text-[#2CE5A7]" />
        Baixar backup completo (JSON)
      </button>
    </div>
  );
}
