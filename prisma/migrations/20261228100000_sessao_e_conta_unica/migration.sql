-- Versão da sessão: aumenta ao trocar a senha
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Se uma conta fixa já tem mais de um lançamento no mesmo mês, mantém a ligação em um deles (de
-- preferência o pago, depois o mais antigo) e deixa os outros como lançamentos avulsos.
-- Nenhum lançamento é apagado e nenhum valor muda.
UPDATE "Transaction" AS t
SET "recurringRuleId" = NULL
FROM (
  SELECT "id",
         ROW_NUMBER() OVER (
           PARTITION BY "userId", "recurringRuleId", "monthKey"
           ORDER BY "isPaid" DESC, "createdAt" ASC, "id" ASC
         ) AS posicao
  FROM "Transaction"
  WHERE "recurringRuleId" IS NOT NULL
) AS repetidos
WHERE t."id" = repetidos."id" AND repetidos.posicao > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "Transaction_userId_recurringRuleId_monthKey_key"
  ON "Transaction"("userId", "recurringRuleId", "monthKey");
