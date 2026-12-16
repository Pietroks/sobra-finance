import { Transaction } from '../types/finance';
import { createId, getTodayISO } from './format';

/**
 * Parser de CSV de extrato/fatura (compatível com formatos comuns do C6 Bank e bancos BR).
 */
export function parseC6Csv(csvText: string): Transaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const results: Transaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length < 3) continue;

    let isoDate = getTodayISO();
    const dateCol = cols.find(
      (c) => /^\d{2}\/\d{2}\/\d{4}$/.test(c) || /^\d{4}-\d{2}-\d{2}$/.test(c)
    );
    if (dateCol) {
      if (dateCol.includes('/')) {
        const [d, m, y] = dateCol.split('/');
        isoDate = `${y}-${m}-${d}`;
      } else {
        isoDate = dateCol;
      }
    }

    let amountRaw = 0;
    for (let j = cols.length - 1; j >= 0; j--) {
      const cleaned = cols[j].replace(/[R$\s.]/g, '').replace(',', '.');
      const num = Number(cleaned);
      if (Number.isFinite(num) && cleaned !== '' && !cols[j].includes('/')) {
        amountRaw = num;
        break;
      }
    }
    if (amountRaw === 0) continue;

    const titleCol =
      cols.find((c) => c !== dateCol && !/^[-+]?R?\$?\s?[\d.,]+$/.test(c) && c.length > 2) ||
      'Lançamento C6';

    const isIncome = amountRaw > 0 && !titleCol.toLowerCase().includes('compra');
    const amount = Math.abs(amountRaw);
    const monthKey = isoDate.slice(0, 7);

    results.push({
      id: createId('c6'),
      title: titleCol.slice(0, 60),
      amount,
      kind: isIncome ? 'income' : 'expense',
      category: isIncome ? 'renda_extra' : 'outros',
      date: isoDate,
      monthKey,
      frequency: 'daily',
      isMandatory: false,
      isPaid: true,
      source: 'c6_csv',
    });
  }

  return results;
}
