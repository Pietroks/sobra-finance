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
      <h2 className="text-lg font-bold text-white">Ajustes, Conta & C6 Bank</h2>

      {statusMsg && (
        <div className="rounded-2xl bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-500/30">
          {statusMsg}
        </div>
      )}

      {/* Sessão do Usuário */}
      <section className="rounded-3xl border border-slate-800 bg-[#101726] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">{user.name}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </section>

      {/* Conta Principal */}
      <section className="rounded-3xl border border-slate-800 bg-[#101726] p-4 space-y-3">
        <h3 className="text-sm font-bold text-white">Nome da Conta Principal</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white"
          />
          <button
            type="button"
            onClick={async () => {
              await onUpdateAccountName(accountName.trim() || 'C6 Bank');
              showToast('Nome da conta atualizado no banco!');
            }}
            className="rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950"
          >
            Salvar
          </button>
        </div>
      </section>

      {/* Banco de Dados Próprio (Next.js + Prisma + SQLite) */}
      <section className="rounded-3xl border border-sky-500/25 bg-[#101726] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4.5 w-4.5 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Backend Next.js + SQLite (Prisma)</h3>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
            Ativo
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Seus dados ficam salvos no seu próprio backend Next.js em banco SQLite local (
          <code className="text-slate-200">prisma/dev.db</code>), com autenticação por cookie seguro
          HttpOnly e zero dependência de Supabase.
        </p>
        <p className="text-xs leading-relaxed text-slate-400">
          Quando quiser publicar na nuvem (Vercel/Railway/VPS), basta apontar a variável{' '}
          <code className="text-sky-300">DATABASE_URL</code> para Turso ou PostgreSQL.
        </p>
      </section>

      {/* Integração C6 Bank / Open Finance */}
      <section className="rounded-3xl border border-slate-800 bg-[#101726] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-4.5 w-4.5 text-amber-400" />
            <h3 className="text-sm font-bold text-white">C6 Bank (Open Finance)</h3>
          </div>
          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
            Fase 1: Manual + CSV
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Você já pode importar o extrato/fatura <strong className="text-slate-200">CSV do C6</strong>{' '}
          na aba <em>Gastos</em>. Como agora temos backend próprio em Next.js, quando quiser ativar
          o <strong className="text-emerald-300">Meu Pluggy (Open Finance)</strong>, suas chaves
          ficam protegidas no servidor do Next.js.
        </p>
      </section>

      {/* Instalar no Celular (PWA) */}
      <section className="rounded-3xl border border-slate-800 bg-[#101726] p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4.5 w-4.5 text-emerald-400" />
          <h3 className="text-sm font-bold text-white">Instalar como App no Celular</h3>
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          <strong className="text-slate-200">Android (Chrome):</strong> Menu (⋮) →{' '}
          <em>"Adicionar à tela inicial"</em> / <em>"Instalar app"</em>.
          <br />
          <strong className="text-slate-200">iPhone (Safari):</strong> Compartilhar (↑) →{' '}
          <em>"Adicionar à Tela de Início"</em>.
        </p>
      </section>

      {/* Exportar Backup */}
      <button
        type="button"
        onClick={handleExportJson}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-[#101726] py-3.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
      >
        <Download className="h-4 w-4 text-emerald-400" />
        Baixar Backup Completo (JSON)
      </button>
    </div>
  );
}
