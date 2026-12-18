'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';

type NotifyMode = 'both' | 'same_day' | 'day_before' | 'off';

const MODE_OPTIONS: { value: NotifyMode; label: string }[] = [
  { value: 'both', label: 'Na véspera e no dia' },
  { value: 'same_day', label: 'No dia' },
  { value: 'day_before', label: 'Na véspera' },
];

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function isIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration();
  return existing ?? navigator.serviceWorker.register('/sw.js');
}

export function NotificationSettings() {
  const [supported, setSupported] = useState(true);
  const [needsInstall, setNeedsInstall] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<NotifyMode>('both');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (!ok) {
      if (isIOS() && !isStandalone()) setNeedsInstall(true);
      else setSupported(false);
      return;
    }
    (async () => {
      try {
        const res = await fetch('/api/push');
        if (res.ok) {
          const data = await res.json();
          if (data.mode && data.mode !== 'off') setMode(data.mode);
        }
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setEnabled(Boolean(sub) && Notification.permission === 'granted');
      } catch {
        // ignora
      }
    })();
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setMessage('Permissão negada. Libere as notificações do Sobra nas configurações do celular.');
        return;
      }
      const keyRes = await fetch('/api/push');
      if (!keyRes.ok) throw new Error('key');
      const { publicKey } = await keyRes.json();
      const reg = await getRegistration();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        }));
      const res = await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) throw new Error('subscribe');
      await fetch('/api/push', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      setEnabled(true);
      await fetch('/api/push/test', { method: 'POST' }).catch(() => {});
      setMessage('Notificações ativadas! Enviamos uma notificação de teste.');
    } catch {
      setMessage('Não foi possível ativar as notificações. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setEnabled(false);
      setMessage('Notificações desativadas neste aparelho.');
    } catch {
      setMessage('Não foi possível desativar. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function changeMode(next: NotifyMode) {
    const prev = mode;
    setMode(next);
    if (!enabled) return;
    const res = await fetch('/api/push', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: next }),
    }).catch(() => null);
    if (!res || !res.ok) {
      setMode(prev);
      setMessage('Não foi possível salvar a preferência.');
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage(null);
    const res = await fetch('/api/push/test', { method: 'POST' }).catch(() => null);
    const data = res && res.ok ? await res.json() : null;
    setMessage(
      data?.ok ? 'Notificação de teste enviada.' : 'Não chegou em nenhum aparelho. Tente ativar de novo.'
    );
    setBusy(false);
  }

  return (
    <section className="space-y-3 rounded-2xl border border-hairline bg-surface p-4">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-mint" />
        <h2 className="text-sm font-bold text-ink">Lembretes de vencimento</h2>
      </div>
      <p className="text-xs leading-relaxed text-ink-secondary">
        Receba uma notificação no celular quando uma conta obrigatória ainda não paga estiver para
        vencer (por volta das 8h).
      </p>

      {needsInstall ? (
        <p className="text-xs leading-relaxed text-amber-bill">
          No iPhone, as notificações só funcionam com o Sobra instalado: Compartilhar (↑) →{' '}
          <em>Adicionar à Tela de Início</em>, abra pelo ícone e volte aqui.
        </p>
      ) : !supported ? (
        <p className="text-xs leading-relaxed text-ink-muted">
          Este navegador não suporta notificações. Tente pelo Chrome no Android ou pelo app
          instalado no iPhone.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-1 rounded-full border border-hairline bg-obsidian p-1">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => void changeMode(opt.value)}
                className={`min-h-[44px] rounded-full px-1 text-[11px] font-bold leading-tight ${
                  mode === opt.value ? 'bg-mint text-obsidian' : 'text-ink-secondary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {enabled ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendTest()}
                  className="flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface-elevated px-4 text-xs font-bold text-ink disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5 text-mint" />
                  Enviar teste
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void disable()}
                  className="flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-surface-elevated px-4 text-xs font-bold text-ink-secondary disabled:opacity-60"
                >
                  <BellOff className="h-3.5 w-3.5" />
                  Desativar neste aparelho
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void enable()}
                className="flex h-11 items-center gap-1.5 rounded-full bg-mint px-5 text-xs font-bold text-obsidian disabled:opacity-60"
              >
                <Bell className="h-4 w-4" />
                Ativar notificações
              </button>
            )}
          </div>
        </>
      )}

      {message && (
        <p role="status" className="text-xs font-semibold text-ink">
          {message}
        </p>
      )}
    </section>
  );
}
