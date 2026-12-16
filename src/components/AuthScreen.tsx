'use client';

import { useState } from 'react';
import { Lock, Mail, User } from 'lucide-react';
import { SobraMark } from './SobraLogo';

interface AuthScreenProps {
  onAuthenticated: () => Promise<void>;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [initialBalance, setInitialBalance] = useState('3000');
  const [seedDemo, setSeedDemo] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : {
              name,
              email,
              password,
              initialBalance: Number(initialBalance.replace(',', '.')) || 0,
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
      setError('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#060709] px-5 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <SobraMark className="mx-auto h-14 w-14" />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#F8FAFC]">sobra</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#8A94A6]">
            Saiba exatamente quanto sobra no mês — e faça render sem prender seu dinheiro
          </p>
        </div>

        <div className="rounded-3xl border border-[#1F2430] bg-[#0D0F14] p-5">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-full border border-[#1F2430] bg-[#060709] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`h-10 rounded-full text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-[#2CE5A7] text-[#060709]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              Criar conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`h-10 rounded-full text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-[#2CE5A7] text-[#060709]'
                  : 'text-[#8A94A6] hover:text-[#F8FAFC]'
              }`}
            >
              Entrar
            </button>
          </div>

          {error && (
            <div className="mb-3 rounded-xl border border-[#F26D6D]/30 bg-[#F26D6D]/10 px-3 py-2 text-xs font-semibold text-[#F26D6D]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#8A94A6]">Seu nome</label>
                <div className="flex h-11 items-center gap-2 rounded-xl border border-[#1F2430] bg-[#060709] px-3">
                  <User className="h-4 w-4 text-[#5B6475]" />
                  <input
                    type="text"
                    placeholder="Ex: Pietro"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-transparent text-sm text-[#F8FAFC] placeholder:text-[#5B6475] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#8A94A6]">E-mail</label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-[#1F2430] bg-[#060709] px-3">
                <Mail className="h-4 w-4 text-[#5B6475]" />
                <input
                  type="email"
                  placeholder="voce@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-transparent text-sm text-[#F8FAFC] placeholder:text-[#5B6475] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#8A94A6]">Senha ou PIN</label>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-[#1F2430] bg-[#060709] px-3">
                <Lock className="h-4 w-4 text-[#5B6475]" />
                <input
                  type="password"
                  placeholder="Mínimo 4 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={4}
                  className="w-full bg-transparent text-sm text-[#F8FAFC] placeholder:text-[#5B6475] focus:outline-none"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#8A94A6]">
                    Saldo em conta hoje (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                    className="font-mono-num h-11 w-full rounded-xl border border-[#1F2430] bg-[#060709] px-3.5 text-sm font-bold text-[#F8FAFC] focus:border-[#2CE5A7] focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2.5 pt-1 text-xs text-[#8A94A6]">
                  <input
                    type="checkbox"
                    checked={seedDemo}
                    onChange={(e) => setSeedDemo(e.target.checked)}
                    className="h-4 w-4 accent-[#2CE5A7]"
                  />
                  Começar com exemplos de contas fixas e CDB C6
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 h-12 w-full rounded-full bg-[#2CE5A7] text-sm font-bold text-[#060709] transition hover:brightness-105 disabled:opacity-60"
            >
              {loading
                ? 'Carregando...'
                : mode === 'register'
                  ? 'Criar minha conta'
                  : 'Entrar no Sobra'}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-[#5B6475]">
          Backend próprio em Next.js + PostgreSQL (Neon). Seus dados ficam salvos só no seu banco.
        </p>
      </div>
    </div>
  );
}
