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
      setError('Erro de conexão com o servidor Next.js.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090d16] px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <SobraMark className="mx-auto h-16 w-16 shadow-xl shadow-emerald-500/10" />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">sobra</h1>
          <p className="mt-1 text-xs text-slate-400">
            Saiba exatamente quanto sobra no mês — e faça render sem prender seu dinheiro
          </p>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-[#101726] p-5 shadow-2xl">
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Criar Conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Entrar
            </button>
          </div>

          {error && (
            <div className="mb-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">Seu nome</label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3">
                  <User className="h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Ex: Pietro"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-transparent py-2.5 text-sm text-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">E-mail</label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3">
                <Mail className="h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  placeholder="voce@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-transparent py-2.5 text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Senha ou PIN</label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3">
                <Lock className="h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  placeholder="Mínimo 4 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={4}
                  className="w-full bg-transparent py-2.5 text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-400">
                    Saldo inicial em conta hoje (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value)}
                    className="font-mono-num w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 pt-1 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={seedDemo}
                    onChange={(e) => setSeedDemo(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  Começar com exemplos de contas fixas e CDB C6 (você pode editar/apagar)
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-2xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {loading
                ? 'Carregando...'
                : mode === 'register'
                  ? 'Criar minha conta'
                  : 'Entrar no Sobra'}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-slate-500">
          Backend próprio em Next.js + PostgreSQL (Neon). Seus dados ficam salvos só no seu banco.
        </p>
      </div>
    </div>
  );
}
