'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SobraMark } from './SobraLogo';
import { formatMonthLabel, shiftMonth } from '../lib/format';

interface MonthSelectorProps {
  monthKey: string;
  onChangeMonth: (next: string) => void;
  accountName: string;
}

export function MonthSelector({ monthKey, onChangeMonth, accountName }: MonthSelectorProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-xl safe-top">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2.5">
          <SobraMark className="h-9 w-9 shrink-0 drop-shadow" />
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
              sobra
            </h1>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">{accountName}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-slate-900/90 p-1 ring-1 ring-slate-800">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, -1))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 hover:text-white active:scale-95"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[116px] text-center text-xs font-semibold text-slate-100">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, 1))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-800 hover:text-white active:scale-95"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
