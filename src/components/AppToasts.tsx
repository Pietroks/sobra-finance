'use client';

import { RotateCcw, X } from 'lucide-react';
import { formatMonthLabel } from '../lib/format';
import type { InfoToast, PendingUndo } from '../hooks/useFeedback';

/** Aviso de erro no topo, com botão de fechar. */
export function ErrorBanner({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="alert" className="mx-auto mt-3 flex max-w-md items-center justify-between gap-2 px-5">
      <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-coral/35 bg-coral/10 px-3.5 py-2 text-xs font-semibold text-coral">
        <span>{message}</span>
        <button
          type="button"
          onClick={onClose}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-coral/15"
          aria-label="Fechar aviso de erro"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Aviso informativo no topo; pode levar ao mês onde o lançamento foi parar. */
export function InfoBanner({ toast, onGoToMonth }: { toast: InfoToast; onGoToMonth: (monthKey: string) => void }) {
  return (
    <div role="status" className="mx-auto mt-3 flex max-w-md items-center justify-between gap-2 px-4">
      <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-mint/35 bg-mint/10 px-3.5 py-2.5 text-xs font-semibold text-mint">
        <span className="min-w-0">{toast.text}</span>
        {toast.targetMonth && (
          <button
            type="button"
            onClick={() => {
              if (toast.targetMonth) onGoToMonth(toast.targetMonth);
            }}
            className="h-9 shrink-0 whitespace-nowrap rounded-full bg-mint px-3 text-[11px] font-bold text-obsidian"
          >
            Ver {formatMonthLabel(toast.targetMonth)}
          </button>
        )}
      </div>
    </div>
  );
}

/** Toast "Desfazer" para exclusões (5s). */
export function UndoToast({ pending, onUndo }: { pending: PendingUndo; onUndo: () => void }) {
  return (
    <div role="status" className="fixed bottom-24 left-0 right-0 z-40 mx-auto max-w-md px-5">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-hairline-strong bg-surface-elevated px-4 py-2.5 shadow-2xl">
        <span className="truncate text-xs font-semibold text-ink">{pending.label}</span>
        <button
          type="button"
          onClick={onUndo}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-mint px-3.5 text-xs font-bold text-obsidian"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Desfazer
        </button>
      </div>
    </div>
  );
}
