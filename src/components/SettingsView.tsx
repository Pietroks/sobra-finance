'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { FinanceState } from '../types/finance';
import { DataSettings } from './DataSettings';
import { NotificationSettings } from './NotificationSettings';

interface SettingsViewProps {
  state: FinanceState;
  user: { name: string; email: string; hasRecoveryCode?: boolean };
  onUpdateAccountName: (name: string) => Promise<boolean>;
  onLogout: () => Promise<void>;
  onRestored: () => Promise<void>;
  onAccountDeleted: () => void;
}

export function SettingsView({
  state,
  user,
  onUpdateAccountName,
  onLogout,
  onRestored,
  onAccountDeleted,
}: SettingsViewProps) {
  const [accountName, setAccountName] = useState(state.accountName);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [showChangePwd, setShowChangePwd] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [hasRecovery, setHasRecovery] = useState(Boolean(user.hasRecoveryCode));
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [generatingKey, setGeneratingKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    setHasRecovery(Boolean(user.hasRecoveryCode));
  }, [user.hasRecoveryCode]);

  useEffect(() => {
    setAccountName(state.accountName);
  }, [state.accountName]);

  function showToast(msg: string) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdError(null);
    if (newPassword.length < 8) {
      setPwdError('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('As duas novas senhas não conferem.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdError(data.error || 'Não foi possível alterar a senha.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowChangePwd(false);
      showToast('Senha alterada! Os outros aparelhos saíram da conta.');
    } catch {
      setPwdError('Erro de conexão. Tente novamente.');
    } finally {
      setSavingPwd(false);
    }
  }

  async function handleGenerateRecoveryKey() {
    if (generatingKey) return;
    setGeneratingKey(true);
    setCopiedKey(false);
    try {
      const res = await fetch('/api/auth/recovery-code', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.recoveryCode) {
        showToast('Não foi possível gerar a chave agora. Tente novamente.');
        return;
      }
      setGeneratedKey(String(data.recoveryCode));
      setHasRecovery(true);
    } catch {
      showToast('Erro de conexão ao gerar a chave.');
    } finally {
      setGeneratingKey(false);
    }
  }

  async function handleCopyRecoveryKey() {
    if (!generatedKey) return;
    try {
      await navigator.clipboard.writeText(generatedKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 3000);
    } catch {
      showToast('Selecione e copie o código manualmente.');
    }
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

      <a
        href="/relatorio"
        className="flex min-h-[48px] items-center justify-between rounded-2xl border border-hairline bg-surface px-4 text-sm font-bold text-ink"
      >
        Relatórios mensais
        <span className="text-xs font-semibold text-mint">Abrir</span>
      </a>

      <NotificationSettings />

      <section className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-mint" />
              <h2 className="text-sm font-bold text-ink">Alterar senha</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setPwdError(null);
                setShowChangePwd((v) => !v);
              }}
              className="h-11 shrink-0 rounded-full border border-hairline bg-surface-elevated px-4 text-xs font-semibold text-ink hover:bg-surface-hover"
            >
              {showChangePwd ? 'Fechar' : 'Alterar'}
            </button>
          </div>

          {showChangePwd && (
            <form onSubmit={handleChangePassword} className="space-y-2.5 pt-1">
              {pwdError && (
                <p role="alert" className="text-xs font-semibold text-coral">
                  {pwdError}
                </p>
              )}
              <input
                type="password"
                autoComplete="current-password"
                aria-label="Senha atual"
                placeholder="Senha atual"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
              />
              <input
                type="password"
                autoComplete="new-password"
                aria-label="Nova senha"
                placeholder="Nova senha (mín. 8 caracteres)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
              />
              <input
                type="password"
                autoComplete="new-password"
                aria-label="Confirmar nova senha"
                placeholder="Confirmar nova senha"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPwd}
                className="h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
              >
                {savingPwd ? 'Salvando...' : 'Salvar nova senha'}
              </button>
            </form>
          )}
        </div>

        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-amber-bill" />
              <h2 className="text-sm font-bold text-ink">Chave de recuperação</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                hasRecovery
                  ? 'bg-mint/15 text-mint'
                  : 'bg-amber-bill/15 text-amber-bill'
              }`}
            >
              {hasRecovery ? 'Ativa' : 'Não gerada'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Guarde esta chave nas suas notas. Se um dia esquecer a senha, use-a em{' '}
            <strong className="text-ink">Esqueci minha senha</strong> na tela de login para criar
            uma nova.
          </p>

          {generatedKey && (
            <div className="space-y-2 rounded-xl border border-mint/40 bg-obsidian p-3">
              <p className="text-[11px] font-semibold text-mint">
                Anote agora — ela só aparece uma vez:
              </p>
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono-num truncate text-sm font-bold tracking-wider text-ink">
                  {generatedKey}
                </code>
                <button
                  type="button"
                  onClick={handleCopyRecoveryKey}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-mint px-3.5 text-xs font-bold text-obsidian"
                >
                  {copiedKey ? (
                    <>
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      Copiada
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={generatingKey}
            onClick={handleGenerateRecoveryKey}
            className="h-11 w-full rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink transition hover:bg-surface-hover disabled:opacity-60"
          >
            {generatingKey
              ? 'Gerando...'
              : hasRecovery
                ? 'Gerar nova chave (substitui a anterior)'
                : 'Gerar chave de recuperação'}
          </button>
        </div>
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
              {state.bank?.configured ? 'Open Finance' : 'Via CSV'}
            </span>
          </div>
          {state.bank?.configured ? (
            <p className="text-xs leading-relaxed text-ink-secondary">
              Conectado pelo Open Finance (Pluggy). O app busca conta, fatura e investimentos todo dia às 8h, ou na
              hora pelo botão <strong className="text-ink">Sincronizar</strong> no Início. Não importe CSV do mesmo
              período: os movimentos já vêm do banco.
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-ink-secondary">
              Exporte o extrato ou fatura em CSV pelo app do seu banco e importe na aba{' '}
              <strong className="text-ink">Movimentos</strong>.
            </p>
          )}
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

      <DataSettings state={state} onRestored={onRestored} onAccountDeleted={onAccountDeleted} />
    </div>
  );
}
