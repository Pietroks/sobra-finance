import { describe, expect, it } from 'vitest';
import { decodeCsv, parseBankCsv, parseCsvAmount, parseCsvDate, splitDuplicates } from '@/lib/csvC6';

const TODAY = '2026-12-28';
const rows = (csv: string) =>
  parseBankCsv(csv, TODAY).transactions.map((t) => [t.date, t.title, t.amount, t.kind]);

describe('parseCsvAmount', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['1234.56', 1234.56],
    ['1,234.56', 1234.56],
    ['-1234.56', -1234.56],
    ['R$ 1.200', 1200],
    ['-R$ 10,50', -10.5],
    ['R$ -10,50', -10.5],
    ['10,50-', -10.5],
    ['(10,50)', -10.5],
    ['1.234.567,89', 1234567.89],
  ])('%s', (raw, expected) => expect(parseCsvAmount(raw)).toBe(expected));
  it('não inventa valor', () => {
    expect(parseCsvAmount('')).toBeNull();
    expect(parseCsvAmount('Unica')).toBeNull();
  });
});

it('datas inválidas são recusadas', () => {
  expect(parseCsvDate('10/12/2026')).toBe('2026-12-10');
  expect(parseCsvDate('10/12/26')).toBe('2026-12-10');
  expect(parseCsvDate('2026-12-10T10:00')).toBe('2026-12-10');
  expect(parseCsvDate('31/02/2026')).toBeNull();
});

describe('parseBankCsv', () => {
  it('ponto decimal não vira centena de milhar', () => {
    expect(rows('Data,Descricao,Valor\n10/12/2026,Mercado,-1234.56\n11/12/2026,Pix,10.00')).toEqual([
      ['2026-12-10', 'Mercado', 1234.56, 'expense'],
      ['2026-12-11', 'Pix', 10, 'income'],
    ]);
  });
  it('extrato com entrada, saída e saldo ignora o saldo', () => {
    const csv =
      'Extrato da conta\nAgência: 1\n\nData Lançamento,Data Contábil,Título,Descrição,Entrada(R$),Saída(R$),Saldo do Dia(R$)\n' +
      '10/12/2026,10/12/2026,Pix enviado,"Loja A, filial",0.00,50.00,2300.00\n' +
      '11/12/2026,11/12/2026,Salário,,3000.00,0.00,5300.00';
    const r = parseBankCsv(csv, TODAY);
    expect(r.kind).toBe('extrato');
    expect(r.transactions.map((t) => [t.title, t.amount, t.kind])).toEqual([
      ['Loja A, filial', 50, 'expense'],
      ['Salário', 3000, 'income'],
    ]);
  });
  it('fatura: compra é gasto, estorno é entrada, pagamento da fatura é ignorado', () => {
    const csv =
      'Data de Compra;Nome no Cartão;Final do Cartão;Categoria;Descrição;Parcela;Valor (em US$);Cotação (em R$);Valor (em R$)\n' +
      '10/12/2026;FULANO;1234;Mercado;SUPER X;Única;0;0;87.90\n' +
      '11/12/2026;FULANO;1234;Casa;LOJA Y;2/10;0;0;100.00\n' +
      '12/12/2026;FULANO;1234;Casa;ESTORNO LOJA Z;Única;0;0;-20.00\n' +
      '13/12/2026;FULANO;1234;-;Inclusao de Pagamento;Única;0;0;-900.00';
    const r = parseBankCsv(csv, TODAY);
    expect(r.kind).toBe('fatura');
    expect(r.ignored).toBe(1);
    expect(r.transactions.map((t) => [t.title, t.amount, t.kind])).toEqual([
      ['SUPER X', 87.9, 'expense'],
      ['LOJA Y (2/10)', 100, 'expense'],
      ['ESTORNO LOJA Z', 20, 'income'],
    ]);
  });
  it('só valores positivos: assume gasto e avisa', () => {
    const r = parseBankCsv('date,title,amount\n2026-12-10,Posto,150.00', TODAY);
    expect(r.signUncertain).toBe(true);
    expect(r.transactions[0].kind).toBe('expense');
  });
  it('data futura entra como pendente', () => {
    const r = parseBankCsv('Data;Descrição;Valor\n10/01/2027;Boleto;-10,00', TODAY);
    expect(r.transactions[0].isPaid).toBe(false);
  });
  it('recusa arquivo sem cabeçalho reconhecível', () => {
    expect(parseBankCsv('a,b,c\n1,2,3', TODAY).error).toBeTruthy();
  });
  it('lê arquivo em Windows-1252', () => {
    const bytes = Uint8Array.from('Descrição', (c) => c.charCodeAt(0));
    expect(decodeCsv(bytes.buffer)).toBe('Descrição');
  });
});

it('duas compras iguais no mesmo dia não são duplicata uma da outra', () => {
  const t = { date: '2026-12-10', amount: 5, title: 'Ônibus' };
  expect(splitDuplicates([], [t, t]).fresh).toHaveLength(2);
  expect(splitDuplicates([t], [t, t]).fresh).toHaveLength(1);
  expect(splitDuplicates([t, t], [t, t]).fresh).toHaveLength(0);
});
