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
    <header className="sticky top-0 z-30 border-b border-hairline bg-obsidian/95 backdrop-blur-md safe-top">
      <div className="mx-auto flex max-w-md items-center justify-between px-5 py-2.5">
        <div className="flex items-center gap-2.5">
          <SobraMark className="h-8 w-8 shrink-0" />
          <span className="text-[19px] font-extrabold tracking-tight text-ink">sobra</span>
        </div>

        <div className="flex items-center rounded-full border border-hairline bg-surface px-0.5">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, -1))}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-elevated hover:text-ink active:scale-95"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[112px] text-center text-xs font-semibold text-ink">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(monthKey, 1))}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-elevated hover:text-ink active:scale-95"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
