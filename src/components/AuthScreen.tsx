'use client';

import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, User } from 'lucide-react';
import { SobraMark } from './SobraLogo';
import { formatCurrencyMask, parseBRLInput } from '../lib/format';

interface AuthScreenProps {
  onAuthenticated: () => Promise<void>;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [initialBalance, setInitialBalance] = useState('');
  const [seedDemo, setSeedDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'reset') {
      if (password.length < 8) {
        setError('A nova senha deve ter pelo menos 8 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('As duas senhas não conferem.');
        return;
      }
    }

    setLoading(true);

    try {
      const endpoint =
        mode === 'login'
          ? '/api/auth/login'
          : mode === 'register'
            ? '/api/auth/register'
            : '/api/auth/reset-password';
      const payload =
        mode === 'login'
          ? { email, password }
          : mode === 'reset'
            ? { email, recoveryCode, newPassword: password }
            : {
                name,
                email,
                password,
                initialBalance: (() => {
                  const parsed = parseBRLInput(initialBalance);
                  return Number.isFinite(parsed) ? parsed : 0;
                })(),
                seedDemo,
              };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível autenticar.');
        setLoading(false);
        return;
      }

      await onAuthenticated();
    } catch {
      setError('Erro de conexão. Tente novamente em instantes.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-5 py-6">
      <div className="w-full max-w-sm space-y-5">
        <div className="text-center">
          <SobraMark className="mx-auto h-12 w-12" />
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink">sobra</h1>
          <p className="mt-1 text-balance text-xs leading-relaxed text-ink-secondary">
            Saiba quanto sobra no mês — e faça render sem prender seu dinheiro
          </p>
        </div>

        <div className="rounded-3xl border border-hairline bg-surface p-5">
          {mode === 'reset' ? (
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setPassword('');
                  setConfirmPassword('');
                }}
                className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-hairline bg-obsidian text-ink-secondary hover:text-ink"
                aria-label="Voltar para o login"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h2 className="text-sm font-bold text-ink">Redefinir senha</h2>
                <p className="text-[11px] text-ink-secondary">
                  Use sua chave de recuperação salva na aba Conta
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-full border border-hairline bg-obsidian p-1">
              <button
                type="button"
                aria-pressed={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`h-11 rounded-full text-xs font-bold transition ${
                  mode === 'login' ? 'bg-mint text-obsidian' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                aria-pressed={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`h-11 rounded-full text-xs font-bold transition ${
                  mode === 'register'
                    ? 'bg-mint text-obsidian'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Criar conta
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2 text-xs font-semibold text-coral"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1 block text-xs font-medium text-ink-secondary"
                >
                  Seu nome
                </label>
                <div className="flex h-11 items-center gap-2.5 rounded-xl border border-hairline bg-obsidian px-3 transition focus-within:border-mint">
                  <User className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Como prefere ser chamado"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1 block text-xs font-medium text-ink-secondary"
              >
                E-mail
              </label>
              <div className="flex h-11 items-center gap-2.5 rounded-xl border border-hairline bg-obsidian px-3 transition focus-within:border-mint">
                <Mail className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="voce@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                />
              </div>
            </div>

            {mode === 'reset' && (
              <div>
                <label
                  htmlFor="auth-recovery"
                  className="mb-1 block text-xs font-medium text-ink-secondary"
                >
                  Chave de recuperação
                </label>
                <div className="flex h-11 items-center gap-2.5 rounded-xl border border-hairline bg-obsidian px-3 transition focus-within:border-mint">
                  <KeyRound className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <input
                    id="auth-recovery"
                    type="text"
                    autoComplete="off"
                    placeholder="SOBRA-XXXX-XXXX-XXXX"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    required
                    className="font-mono-num w-full bg-transparent text-xs font-bold uppercase tracking-wider text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1 block text-xs font-medium text-ink-secondary"
              >
                {mode === 'reset' ? 'Nova senha ou PIN' : 'Senha ou PIN'}
              </label>
              <div className="flex h-11 items-center gap-2.5 rounded-xl border border-hairline bg-obsidian pl-3 pr-1 transition focus-within:border-mint">
                <Lock className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'login' ? 'Digite sua senha' : 'Mínimo 8 caracteres'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'reset' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1 block text-xs font-medium text-ink-secondary"
                >
                  Confirmar nova senha
                </label>
                <div className="flex h-11 items-center gap-2.5 rounded-xl border border-hairline bg-obsidian px-3 transition focus-within:border-mint">
                  <Lock className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Repita a nova senha"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setPassword('');
                    setConfirmPassword('');
                  }}
                  className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-mint hover:underline"
                >
                  Esqueci minha senha
                </button>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-balance"
                    className="mb-1 block text-xs font-medium text-ink-secondary"
                  >
                    Quanto você tem na conta hoje? (opcional)
                  </label>
                  <div className="flex h-11 items-center gap-2 rounded-xl border border-hairline bg-obsidian px-3 transition focus-within:border-mint">
                    <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                    <input
                      id="auth-balance"
                      type="text"
                      inputMode="numeric"
                      placeholder="0,00"
                      value={initialBalance}
                      onChange={(e) => setInitialBalance(formatCurrencyMask(e.target.value))}
                      className="font-mono-num w-full bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>
                </div>

                <label
                  htmlFor="auth-demo"
                  className="flex min-h-[44px] items-center gap-2.5 text-xs text-ink-secondary"
                >
                  <input
                    id="auth-demo"
                    type="checkbox"
                    checked={seedDemo}
                    onChange={(e) => setSeedDemo(e.target.checked)}
                    className="h-4 w-4 accent-mint"
                  />
                  Preencher com contas de exemplo para testar
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 h-12 w-full rounded-full bg-mint text-sm font-bold text-obsidian transition hover:brightness-105 disabled:opacity-60"
            >
              {loading
                ? 'Aguarde...'
                : mode === 'register'
                  ? 'Criar minha conta'
                  : mode === 'reset'
                    ? 'Redefinir e entrar'
                    : 'Entrar no Sobra'}
            </button>
          </form>
        </div>

        <p className="text-balance text-center text-[11px] text-ink-muted">
          Seus dados financeiros ficam salvos com segurança e acessíveis no celular ou computador.
        </p>
      </div>
    </div>
  );
}
