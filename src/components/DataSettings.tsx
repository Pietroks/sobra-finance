'use client';

import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { FinanceState } from '../types/finance';
import { getTodayISO } from '../lib/format';

interface DataSettingsProps {
  state: FinanceState;
  onRestored: () => Promise<void>;
  onAccountDeleted: () => void;
}

interface PendingBackup {
  data: unknown;
  counts: string;
}

export function DataSettings({ state, onRestored, onAccountDeleted }: DataSettingsProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingBackup | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function downloadBackup(prefix = 'sobra-backup') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prefix}-${getTodayISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMessage(null);
    try {
      const data = JSON.parse(await file.text());
      const size = (v: unknown) => {
        if (!Array.isArray(v)) throw new Error('invalid');
        return v.length;
      };
      setPending({
        data,
        counts: `${size(data.transactions)} lançamentos, ${size(data.recurringBills)} contas fixas e ${size(data.investments)} investimentos`,
      });
    } catch {
      setMessage({ text: 'Este arquivo não é uma cópia do Sobra.', isError: true });
    }
  }

  async function handleRestore() {
    if (!pending || busy) return;
    setBusy(true);
    downloadBackup('sobra-antes-de-restaurar');
    try {
      const res = await fetch('/api/account/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending.data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setMessage({
          text: body.error || 'Não foi possível restaurar. Seus dados não mudaram.',
          isError: true,
        });
        return;
      }
      setPending(null);
      await onRestored();
      setMessage({ text: 'Cópia restaurada!', isError: false });
    } catch {
      setMessage({ text: 'Erro de conexão. Confira seus dados e tente de novo.', isError: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setDeleteError(null);
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setDeleteError(body.error || 'Não foi possível excluir a conta.');
        return;
      }
      onAccountDeleted();
    } catch {
      setDeleteError('Erro de conexão. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="space-y-3 rounded-2xl border border-hairline bg-surface p-4">
        <h2 className="text-sm font-bold text-ink">Cópia dos meus dados</h2>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Baixe um arquivo com tudo que você cadastrou. Se precisar, restaure a partir dele.
        </p>
        {message && (
          <p
            role={message.isError ? 'alert' : 'status'}
            className={`text-xs font-semibold ${message.isError ? 'text-coral' : 'text-mint'}`}
          >
            {message.text}
          </p>
        )}
        {pending ? (
          <div className="space-y-2.5 rounded-xl border border-amber-bill/40 bg-amber-bill/10 p-3">
            <p className="text-xs leading-relaxed text-ink">
              O arquivo tem {pending.counts}. Restaurar <strong>substitui tudo</strong> que está na
              sua conta hoje. Antes disso, uma cópia dos dados atuais será baixada.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPending(null)}
                className="h-11 rounded-full border border-hairline bg-surface-elevated text-xs font-semibold text-ink"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRestore()}
                className="h-11 rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
              >
                {busy ? 'Restaurando...' : 'Substituir tudo'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => downloadBackup()}
              className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink hover:bg-surface-hover"
            >
              <Download className="h-4 w-4 text-mint" />
              Baixar cópia
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-hairline bg-surface-elevated text-xs font-bold text-ink hover:bg-surface-hover"
            >
              <Upload className="h-4 w-4 text-ink-secondary" />
              Restaurar
            </button>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          aria-label="Arquivo de cópia do Sobra"
          onChange={(e) => void handleFile(e)}
          className="hidden"
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-hairline bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">Excluir minha conta</h2>
          <button
            type="button"
            aria-expanded={showDelete}
            onClick={() => {
              setShowDelete((v) => !v);
              setPassword('');
              setDeleteError(null);
            }}
            className="h-11 shrink-0 rounded-full border border-hairline bg-surface-elevated px-4 text-xs font-semibold text-ink-secondary hover:text-coral"
          >
            {showDelete ? 'Cancelar' : 'Excluir'}
          </button>
        </div>
        {showDelete && (
          <form onSubmit={handleDelete} className="space-y-2.5">
            <p className="text-xs leading-relaxed text-ink-secondary">
              Apaga sua conta, lançamentos, contas fixas e investimentos. <strong className="text-ink">Não tem volta.</strong>{' '}
              Se quiser guardar algo, baixe uma cópia antes.
            </p>
            {deleteError && (
              <p role="alert" className="text-xs font-semibold text-coral">
                {deleteError}
              </p>
            )}
            <input
              type="password"
              autoComplete="current-password"
              aria-label="Sua senha para confirmar a exclusão"
              placeholder="Digite sua senha para confirmar"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !password}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-full border border-coral/40 bg-coral/10 text-xs font-bold text-coral disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {busy ? 'Excluindo...' : 'Excluir para sempre'}
            </button>
          </form>
        )}
      </section>
    </>
  );
}
