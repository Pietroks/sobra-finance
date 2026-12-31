'use client';

import type { LucideIcon } from 'lucide-react';
import { Home, ListOrdered, Plus, TrendingUp, User } from 'lucide-react';
import type { ActiveTab } from '../types/finance';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelect: (tab: ActiveTab) => void;
  onNewEntry: () => void;
}

const ITEMS: { tab: ActiveTab; label: string; Icon: LucideIcon }[] = [
  { tab: 'home', label: 'Início', Icon: Home },
  { tab: 'movements', label: 'Movimentos', Icon: ListOrdered },
  { tab: 'investments', label: 'Investir', Icon: TrendingUp },
  { tab: 'settings', label: 'Conta', Icon: User },
];

function NavButton({ tab, label, Icon, active, onSelect }: (typeof ITEMS)[number] & { active: boolean; onSelect: (tab: ActiveTab) => void }) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={() => onSelect(tab)}
      className={`flex min-h-[48px] flex-col items-center justify-center gap-1 whitespace-nowrap text-[10px] font-semibold transition sm:text-[11px] ${
        active ? 'text-ink' : 'text-ink-secondary hover:text-ink'
      }`}
    >
      <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
      <span>{label}</span>
      <span className={`h-1 w-1 rounded-full ${active ? 'bg-mint' : 'bg-transparent'}`} />
    </button>
  );
}

/** Barra de navegação fixa no rodapé, com o botão de novo lançamento no meio. */
export function BottomNav({ activeTab, onSelect, onNewEntry }: BottomNavProps) {
  const [first, second, third, fourth] = ITEMS;
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-hairline bg-obsidian/95 backdrop-blur-md safe-bottom"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-1 pt-2">
        <NavButton {...first} active={activeTab === first.tab} onSelect={onSelect} />
        <NavButton {...second} active={activeTab === second.tab} onSelect={onSelect} />
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onNewEntry}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-mint text-obsidian transition hover:brightness-105 active:scale-95"
            aria-label="Novo lançamento"
          >
            <Plus className="h-6 w-6 stroke-[2.6]" />
          </button>
        </div>
        <NavButton {...third} active={activeTab === third.tab} onSelect={onSelect} />
        <NavButton {...fourth} active={activeTab === fourth.tab} onSelect={onSelect} />
      </div>
    </nav>
  );
}
