'use client';

import { useState } from 'react';
import type { InvestmentType, LiquidityTier } from '../types/finance';

/** Campos do formulário "Registrar investimento/cofrinho" (o simulador também preenche). */
export function useInvestmentAddForm() {
  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState<'investment' | 'goal'>('investment');
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [type, setType] = useState<InvestmentType>('cdb_liquidez');
  const [amountStr, setAmountStr] = useState('');
  const [targetAmountStr, setTargetAmountStr] = useState('');
  const [monthlyGoalStr, setMonthlyGoalStr] = useState('');
  const [cdiPctStr, setCdiPctStr] = useState('100');
  const [liquidity, setLiquidity] = useState<LiquidityTier>('imediata_d0');
  const [isTaxFree, setIsTaxFree] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);

  return {
    showAddForm,
    setShowAddForm,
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
  };
}

export type InvestmentAddFormState = ReturnType<typeof useInvestmentAddForm>;
