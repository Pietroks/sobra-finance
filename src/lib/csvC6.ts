import { Transaction } from '../types/finance';
import { createId, getTodayISO } from './format';

export type CsvKind = 'extrato' | 'fatura' | 'indefinido';

export interface CsvParseResult {
  kind: CsvKind;
  transactions: Transaction[];
  ignored: number; // linhas sem data/valor, saldos e pagamentos de fatura
  signUncertain: boolean; // só valores positivos: não dá para saber se é gasto ou entrada
  error?: string;
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Lê CSV respeitando aspas (campos com vírgula, aspas duplas e quebras de linha). */
export function splitCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const pushRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') pushRow();
    else if (ch !== '\r') cell += ch;
  }
  pushRow();
  return rows;
}

/** Aceita "1.234,56", "1234.56", "1,234.56", "-R$ 10,50", "10,50-" e "(10,50)". */
export function parseCsvAmount(raw: string): number | null {
  let s = raw.replace(/R\$|\s|\u00a0/gi, '').replace(/[−–]/g, '-');
  if (!s) return null;
  const negative = /^-|-$|^\(.*\)$/.test(s);
  s = s.replace(/[-+()]/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const comma = s.lastIndexOf(',');
  const dot = s.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    // O último separador é o decimal
    s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (comma >= 0) {
    s = s.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? (negative ? -n : n) : null;
}

export function parseCsvDate(raw: string): string | null {
  const br = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/);
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  let y: string, m: string, d: string;
  if (iso) [, y, m, d] = iso;
  else if (br) {
    [, d, m, y] = br;
    if (y.length === 2) y = `20${y}`;
  } else return null;
  const out = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const check = new Date(`${out}T12:00:00Z`);
  return !Number.isNaN(check.getTime()) && check.toISOString().slice(0, 10) === out ? out : null;
}

interface Columns {
  date: number;
  descriptions: number[];
  amount: number;
  inflow: number;
  outflow: number;
  installment: number;
}

const DESCRIPTION_NAMES = [
  'descricao',
  'titulo',
  'title',
  'historico',
  'estabelecimento',
  'description',
  'lancamento',
  'memo',
];

function findColumns(header: string[]): Columns | null {
  const h = header.map(normalize);
  const find = (re: RegExp) => h.findIndex((c) => re.test(c));
  const date = find(/^(data|date|dt)\b/);
  const inflow = find(/^(entradas?|creditos?)\b/);
  const outflow = find(/^(saidas?|debitos?)\b/);
  const isForeign = (c: string) => /us\$|usd|dolar/.test(c);
  const amounts = h
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => /^(valor|amount|quantia|montante)\b/.test(c) && !isForeign(c));
  const amount = (amounts.find(({ c }) => c.includes('r$')) ?? amounts[0])?.i ?? -1;
  if (date < 0 || (amount < 0 && inflow < 0 && outflow < 0)) return null;
  const descriptions = DESCRIPTION_NAMES.flatMap((name) =>
    h.map((c, i) => (c === name || c.startsWith(`${name} `) ? i : -1)).filter((i) => i >= 0)
  );
  return { date, descriptions, amount, inflow, outflow, installment: find(/^parcelas?\b/) };
}

/**
 * Lê extrato ou fatura em CSV (C6 e outros bancos) pelos NOMES das colunas, sem adivinhar pela
 * posição: a coluna de saldo nunca é confundida com o valor do lançamento.
 */
export function parseBankCsv(csvText: string, todayIso: string = getTodayISO()): CsvParseResult {
  const fail = (error: string): CsvParseResult => ({
    kind: 'indefinido',
    transactions: [],
    ignored: 0,
    signUncertain: false,
    error,
  });
  const text = csvText.replace(/^\uFEFF/, '');

  // O cabeçalho pode vir depois de algumas linhas com dados da conta
  let rows: string[][] = [];
  let headerIdx = -1;
  let cols: Columns | null = null;
  for (const delimiter of [';', ',', '\t']) {
    rows = splitCsv(text, delimiter);
    headerIdx = rows.slice(0, 40).findIndex((r) => r.length >= 2 && findColumns(r) !== null);
    if (headerIdx >= 0) {
      cols = findColumns(rows[headerIdx]);
      break;
    }
  }
  if (!cols) {
    return fail(
      'Não reconheci as colunas deste CSV. Ele precisa ter um cabeçalho com data, descrição e valor.'
    );
  }

  const header = rows[headerIdx].map(normalize).join('|');
  const hasFlow = cols.inflow >= 0 || cols.outflow >= 0;
  const isInvoice = !hasFlow && /cartao|parcela|data d[ae] compra/.test(header);

  const parsed: { date: string; title: string; signed: number }[] = [];
  let ignored = 0;
  for (const row of rows.slice(headerIdx + 1)) {
    const cell = (i: number) => (i >= 0 ? (row[i] ?? '') : '');
    const date = parseCsvDate(cell(cols.date));
    let title = cols.descriptions.map(cell).find(Boolean) || 'Lançamento importado';
    let signed: number | null = null;
    if (hasFlow) {
      const inValue = Math.abs(parseCsvAmount(cell(cols.inflow)) ?? 0);
      const outValue = Math.abs(parseCsvAmount(cell(cols.outflow)) ?? 0);
      signed = inValue - outValue;
    } else {
      signed = parseCsvAmount(cell(cols.amount));
    }
    const plain = normalize(title);
    const isBalanceRow = /^saldo\b/.test(plain);
    // Na fatura, o pagamento da fatura anterior não é entrada de dinheiro
    const isInvoicePayment = isInvoice && /^(inclusao de )?pag(amento|to)\b/.test(plain);
    if (!date || !signed || isBalanceRow || isInvoicePayment) {
      ignored += 1;
      continue;
    }
    const installment = cell(cols.installment).match(/^(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})$/);
    if (installment) title = `${title.slice(0, 50)} (${installment[1]}/${installment[2]})`;
    parsed.push({ date, title: title.slice(0, 60), signed });
  }
  if (parsed.length === 0) {
    return { ...fail('Não encontrei lançamentos com data e valor neste CSV.'), ignored };
  }

  // Fatura: compra vem positiva e estorno negativo. Sem coluna de entrada/saída e só com valores
  // positivos, o mais provável também é lista de compras, mas quem confirma é a pessoa.
  const allPositive = !hasFlow && parsed.every((p) => p.signed > 0);
  const positiveIsExpense = isInvoice || allPositive;

  return {
    kind: isInvoice ? 'fatura' : hasFlow || !allPositive ? 'extrato' : 'indefinido',
    ignored,
    signUncertain: allPositive && !isInvoice,
    transactions: parsed.map(({ date, title, signed }) => {
      const isIncome = positiveIsExpense ? signed < 0 : signed > 0;
      return {
        id: createId('csv'),
        title,
        amount: Number(Math.abs(signed).toFixed(2)),
        kind: isIncome ? 'income' : 'expense',
        category: isIncome && !isInvoice ? 'renda_extra' : 'outros',
        date,
        monthKey: date.slice(0, 7),
        frequency: 'daily',
        isMandatory: false,
        isPaid: date <= todayIso,
        source: 'c6_csv',
      };
    }),
  };
}

/** Decodifica o arquivo: UTF-8 e, se não for válido, Windows-1252 (comum em CSV de banco). */
export function decodeCsv(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

/**
 * Separa o que já está cadastrado. Conta repetições: duas compras iguais no mesmo dia dentro do
 * arquivo são duas compras, a menos que as duas já existam.
 */
export function splitDuplicates<T extends Pick<Transaction, 'date' | 'amount' | 'title'>>(
  existing: Pick<Transaction, 'date' | 'amount' | 'title'>[],
  incoming: T[]
): { fresh: T[]; duplicated: T[] } {
  const keyOf = (t: Pick<Transaction, 'date' | 'amount' | 'title'>) =>
    `${t.date}|${t.amount.toFixed(2)}|${normalize(t.title)}`;
  const counts = new Map<string, number>();
  for (const t of existing) counts.set(keyOf(t), (counts.get(keyOf(t)) ?? 0) + 1);
  const fresh: T[] = [];
  const duplicated: T[] = [];
  for (const t of incoming) {
    const left = counts.get(keyOf(t)) ?? 0;
    if (left > 0) {
      counts.set(keyOf(t), left - 1);
      duplicated.push(t);
    } else fresh.push(t);
  }
  return { fresh, duplicated };
}
