'use client';

import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { formatMonthLabel, getMonthKey, shiftMonth } from '../lib/format';
import { SobraMark } from './SobraLogo';

interface MonthSelectorProps {
  monthKey: string;
  onChangeMonth: (next: string) => void;
  hideValues: boolean;
  onToggleHideValues: () => void;
  hideMonthPicker?: boolean;
}

export function MonthSelector({
  monthKey,
  onChangeMonth,
  hideValues,
  onToggleHideValues,
  hideMonthPicker = false,
}: MonthSelectorProps) {
  const currentMonthKey = getMonthKey();
  const isCurrentMonth = monthKey === currentMonthKey;

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-obsidian/95 backdrop-blur-md safe-top">
      <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex shrink-0 items-center gap-2">
          <SobraMark className="h-8 w-8 shrink-0" />
          <span className="text-[18px] font-extrabold tracking-tight text-ink">sobra</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!hideMonthPicker && (
            <div className="flex items-center rounded-full border border-hairline bg-surface px-0.5">
              <button
                type="button"
                onClick={() => onChangeMonth(shiftMonth(monthKey, -1))}
                className="flex h-11 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-elevated hover:text-ink active:scale-95"
                aria-label="Mês anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => !isCurrentMonth && onChangeMonth(currentMonthKey)}
                title={isCurrentMonth ? 'Mês atual' : 'Voltar para o mês atual'}
                className="min-w-[78px] whitespace-nowrap px-1 text-center text-xs font-semibold text-ink"
              >
                {formatMonthLabel(monthKey)}
                {!isCurrentMonth && (
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-mint">
                    Hoje
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onChangeMonth(shiftMonth(monthKey, 1))}
                className="flex h-11 w-9 items-center justify-center rounded-full text-ink-secondary transition hover:bg-surface-elevated hover:text-ink active:scale-95"
                aria-label="Próximo mês"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleHideValues}
            aria-pressed={hideValues}
            aria-label={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary transition hover:bg-surface-elevated hover:text-ink"
          >
            {hideValues ? <EyeOff className="h-4 w-4 text-mint" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
