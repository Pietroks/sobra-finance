'use client';

import type { InvestmentAddFormState } from '../hooks/useInvestmentAddForm';

import { InvestmentType, LiquidityTier } from '../types/finance';
import { formatCurrencyMask } from '../lib/format';

interface InvestmentAddFormProps {
  form: InvestmentAddFormState;
  savingInv: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

/** Formulário para registrar um investimento ou criar um cofrinho com meta. */
export function InvestmentAddForm({ form, savingInv, onSubmit }: InvestmentAddFormProps) {
  const {
    addMode,
    setAddMode,
    name,
    setName,
    institution,
    setInstitution,
    type,
    setType,
    amountStr,
    setAmountStr,
    targetAmountStr,
    setTargetAmountStr,
    monthlyGoalStr,
    setMonthlyGoalStr,
    cdiPctStr,
    setCdiPctStr,
    liquidity,
    setLiquidity,
    isTaxFree,
    setIsTaxFree,
    invError,
    setInvError,
  } = form;
  return (
            <form
              onSubmit={onSubmit}
              className="space-y-3 rounded-2xl border border-hairline bg-surface p-4"
            >
              <div className="grid grid-cols-2 gap-1.5 rounded-full border border-hairline bg-obsidian p-1">
                <button
                  type="button"
                  aria-pressed={addMode === 'investment'}
                  onClick={() => {
                    setAddMode('investment');
                    setInvError(null);
                  }}
                  className={`h-11 whitespace-nowrap rounded-full px-2 text-xs font-bold transition ${
                    addMode === 'investment'
                      ? 'bg-ink text-obsidian'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Reserva / CDB
                </button>
                <button
                  type="button"
                  aria-pressed={addMode === 'goal'}
                  onClick={() => {
                    setAddMode('goal');
                    setInvError(null);
                  }}
                  className={`h-11 whitespace-nowrap rounded-full px-2 text-xs font-bold transition ${
                    addMode === 'goal'
                      ? 'bg-mint text-obsidian'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Cofrinho / Meta
                </button>
              </div>

              {invError && (
                <p role="alert" className="text-xs font-semibold text-coral">
                  {invError}
                </p>
              )}

              <div>
                <label htmlFor="inv-name" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                  {addMode === 'goal' ? 'Objetivo do cofrinho' : 'Nome do investimento'}
                </label>
                <input
                  id="inv-name"
                  type="text"
                  placeholder={
                    addMode === 'goal'
                      ? 'Ex: TV Nova, Viagem, Celular...'
                      : 'Ex: CDB Liquidez Diária, Limite Garantido...'
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="inv-inst" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {addMode === 'goal' ? 'Onde fica guardado' : 'Banco / Corretora'}
                  </label>
                  <input
                    id="inv-inst"
                    type="text"
                    placeholder={addMode === 'goal' ? 'Ex: C6 Carbon DI' : 'Ex: C6, Nubank, Sofisa'}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-mint focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="inv-amount" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                    {addMode === 'goal' ? 'Já guardado (R$)' : 'Valor atual (R$)'}
                  </label>
                  <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                    <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                    <input
                      id="inv-amount"
                      type="text"
                      inputMode="numeric"
                      placeholder="0,00"
                      value={amountStr}
                      onChange={(e) => setAmountStr(formatCurrencyMask(e.target.value))}
                      required={addMode === 'investment'}
                      className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {addMode === 'goal' ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inv-target" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Meta total (R$)
                      </label>
                      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                        <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                        <input
                          id="inv-target"
                          type="text"
                          inputMode="numeric"
                          placeholder="0,00"
                          value={targetAmountStr}
                          onChange={(e) => setTargetAmountStr(formatCurrencyMask(e.target.value))}
                          className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="inv-monthly-goal" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Guardar / mês (opcional)
                      </label>
                      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                        <span className="font-mono-num text-xs font-bold text-ink-muted">R$</span>
                        <input
                          id="inv-monthly-goal"
                          type="text"
                          inputMode="numeric"
                          placeholder="0,00"
                          value={monthlyGoalStr}
                          onChange={(e) => setMonthlyGoalStr(formatCurrencyMask(e.target.value))}
                          className="font-mono-num w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink-secondary">
                    Se preencher <strong className="text-ink">Guardar / mês</strong>, o cofrinho
                    aparece no Início em <span className="font-semibold text-mint">Menta</span> para
                    guardar em 1 toque — sem contar como conta obrigatória.
                  </p>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inv-rate" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Rendimento
                      </label>
                      {type === 'poupanca' ? (
                        <div className="flex h-11 items-center rounded-xl border border-hairline bg-obsidian/60 px-3 text-xs font-medium text-ink-secondary">
                          Regra oficial da Poupança
                        </div>
                      ) : (
                        <div className="flex h-11 items-center gap-1.5 rounded-xl border border-hairline bg-obsidian px-3 focus-within:border-mint">
                          <input
                            id="inv-rate"
                            type="text"
                            inputMode="decimal"
                            placeholder="100"
                            value={cdiPctStr}
                            onChange={(e) =>
                              setCdiPctStr(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))
                            }
                            className="font-mono-num w-full min-w-0 bg-transparent text-sm font-bold text-ink placeholder:text-ink-muted focus:outline-none"
                          />
                          <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-ink-muted">
                            % do CDI
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label htmlFor="inv-liq" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Resgate / Liquidez
                      </label>
                      <select
                        id="inv-liq"
                        value={liquidity}
                        onChange={(e) => setLiquidity(e.target.value as LiquidityTier)}
                        className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink focus:border-mint focus:outline-none"
                      >
                        <option value="imediata_d0">Liquidez Imediata (D+0)</option>
                        <option value="d1">Resgate D+1</option>
                        <option value="curto_6m">Curto Prazo (6m)</option>
                        <option value="medio_12m">Médio Prazo (12m)</option>
                        <option value="longo">Longo Prazo (+2a)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <div className="flex-1">
                      <label htmlFor="inv-type" className="mb-1 block text-[11px] font-medium text-ink-secondary">
                        Tipo
                      </label>
                      <select
                        id="inv-type"
                        value={type}
                        onChange={(e) => {
                          const next = e.target.value as InvestmentType;
                          setType(next);
                          setIsTaxFree(next === 'lci_lca' || next === 'poupanca');
                        }}
                        className="h-11 w-full rounded-xl border border-hairline bg-obsidian px-3 text-xs text-ink"
                      >
                        <option value="cdb_liquidez">CDB Liquidez Diária</option>
                        <option value="tesouro_selic">Tesouro Selic</option>
                        <option value="lci_lca">LCI / LCA</option>
                        <option value="conta_remunerada">Conta Remunerada</option>
                        <option value="etf_rf">ETF Renda Fixa</option>
                        <option value="poupanca">Poupança</option>
                        <option value="outro">Outro</option>
                      </select>
                    </div>

                    <label
                      htmlFor="inv-taxfree"
                      className="flex min-h-[44px] items-center gap-2 text-xs text-ink-secondary"
                    >
                      <input
                        id="inv-taxfree"
                        type="checkbox"
                        checked={isTaxFree}
                        onChange={(e) => setIsTaxFree(e.target.checked)}
                        className="h-4 w-4 accent-mint"
                      />
                      Isento IR
                    </label>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={savingInv}
                className="h-11 w-full rounded-full bg-mint text-xs font-bold text-obsidian disabled:opacity-60"
              >
                {savingInv
                  ? 'Salvando...'
                  : addMode === 'goal'
                    ? 'Criar cofrinho'
                    : 'Adicionar à carteira'}
              </button>
            </form>
  );
}
