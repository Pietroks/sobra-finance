'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel, shiftMonth } from '../lib/format';
import { SobraMark } from './SobraLogo';

interface MonthSelectorProps {
  monthKey: string;
  onChangeMonth: (next: string) => void;
}

export function MonthSelector({ monthKey, onChangeMonth }: MonthSelectorProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1F2430] bg-[#060709]/95 backdrop-blur-md safe-top">
      <div className="mx-auto flex max-w-md items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2.5">
          <SobraMark className="h-8 w-8 shrink-0" />
          <span className="text-[19px] font-extrabold tracking-tight text-[#F8FAFC]">sobra</span>
        </div>

        <div className="flex items-center rounded-full border border-[#1F2430] bg-[#0D0F14] px-1 py-0.5">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#8A94A6] transition hover:bg-[#14171F] hover:text-[#F8FAFC] active:scale-95"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[116px] text-center text-xs font-semibold text-[#F8FAFC]">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, 1))}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#8A94A6] transition hover:bg-[#14171F] hover:text-[#F8FAFC] active:scale-95"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
