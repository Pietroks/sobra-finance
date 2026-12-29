-- Teto mensal de gastos do dia a dia e data da última conferência com o banco
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "variableBudget" DOUBLE PRECISION;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastBankCheckAt" TIMESTAMP(3);
