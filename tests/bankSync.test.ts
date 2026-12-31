import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/prisma', () => ({ prisma: {} }));
vi.mock('@/lib/pluggy', () => ({ pluggyConfigured: () => false, pluggyGet: vi.fn(), pluggyItemIds: () => [] }));

import { brDate, mapCategory, prettyTitle } from '../src/lib/bankSync';

describe('bankSync helpers', () => {
  it('converte data do banco para o dia de Brasília', () => {
    expect(brDate('2026-12-30T03:00:00.000Z')).toBe('2026-12-30');
    expect(brDate('2026-12-31T01:30:00.000Z')).toBe('2026-12-30');
    // data sem horário não pode virar o dia anterior
    expect(brDate('2026-12-30T00:00:00.000Z')).toBe('2026-12-30');
  });

  it('traduz categorias da Pluggy', () => {
    expect(mapCategory('Groceries', -50).category).toBe('alimentacao');
    expect(mapCategory('Gas stations', -13).category).toBe('transporte');
    expect(mapCategory('Video streaming', -19.9).category).toBe('assinaturas');
    expect(mapCategory('Credit card payment', -699.71).category).toBe('cartao');
    expect(mapCategory('Fixed income', 1.17).category).toBe('investimento');
    expect(mapCategory('Transfer - PIX', 800).category).toBe('renda_extra');
    const debit = mapCategory('Third party transfer - Debit Card', -74.65);
    expect(debit.category).toBe('outros');
    expect(debit.review).toBe(true);
  });

  it('deixa títulos legíveis', () => {
    expect(prettyTitle('DEBITO DE CARTAO')).toBe('Compra no débito');
    expect(prettyTitle('POSTO SANTA TEREZINHA')).toBe('Posto santa terezinha');
    expect(prettyTitle('Pix enviado para MULTI')).toBe('Pix enviado para MULTI');
  });
});

import { describeSync } from '../src/hooks/useBankActions';

describe('resumo da sincronização', () => {
  it('descreve o que mudou', () => {
    expect(describeSync({ created: 1, linked: 2 })).toBe('Pronto: 1 novo, 2 já lançados conferidos.');
    expect(describeSync({ billsPaid: 1, faturaUpdated: true, investmentsUpdated: 3 })).toBe(
      'Pronto: 1 conta marcada como paga, fatura atualizada, 3 investimentos com o valor do banco.'
    );
    expect(describeSync({})).toBe('Tudo igual ao banco, nada novo.');
    expect(describeSync({ balanceAdjust: -1.17 })).toContain('Saldo ajustado em');
  });
});
