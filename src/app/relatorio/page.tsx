import { Suspense } from 'react';
import { MonthlyReport } from '@/components/MonthlyReport';

export const metadata = { title: 'Relatório do mês — Sobra' };

export default function RelatorioPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-ink-secondary">Carregando relatório...</p>}>
      <MonthlyReport />
    </Suspense>
  );
}
