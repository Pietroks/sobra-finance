'use client';

import { useCallback, useRef, useState } from 'react';

export interface PendingUndo {
  label: string;
  undo: () => void;
}

export interface InfoToast {
  text: string;
  targetMonth?: string;
}

/** Avisos do app: erro (5s), informação (7s) e "Desfazer" depois de excluir (5s). */
export function useFeedback() {
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [infoToast, setInfoToast] = useState<InfoToast | null>(null);
  const [pendingUndo, setPendingUndo] = useState<PendingUndo | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notifyError = useCallback((message: string) => {
    setErrorToast(message);
    setTimeout(() => setErrorToast((curr) => (curr === message ? null : curr)), 5000);
  }, []);

  const notifyInfo = useCallback((text: string, targetMonth?: string) => {
    setInfoToast({ text, targetMonth });
    setTimeout(() => setInfoToast((curr) => (curr?.text === text ? null : curr)), 7000);
  }, []);

  // A ação já foi gravada no servidor quando o "Desfazer" aparece: fechar o app não perde nada
  const offerUndo = useCallback((entry: PendingUndo) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setPendingUndo(entry);
    undoTimerRef.current = setTimeout(() => {
      undoTimerRef.current = null;
      setPendingUndo(null);
    }, 5000);
  }, []);

  const clearUndo = useCallback(() => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = null;
    setPendingUndo(null);
  }, []);

  function handleUndo() {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    if (pendingUndo) {
      pendingUndo.undo();
      setPendingUndo(null);
    }
  }

  return {
    errorToast,
    setErrorToast,
    infoToast,
    setInfoToast,
    pendingUndo,
    notifyError,
    notifyInfo,
    offerUndo,
    handleUndo,
    clearUndo,
  };
}
