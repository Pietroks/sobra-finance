# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Brasileiros que usam bancos digitais no dia a dia (como C6 Bank, Nubank e Inter), acessam suas finanças principalmente pelo celular e querem clareza imediata sobre quanto realmente sobra no mês depois de pagar todas as contas obrigatórias — além de aprender e decidir onde aplicar essa sobra sem deixar o dinheiro preso por anos.
- **Initial operator:** O criador do produto (cliente C6 Bank, uso mobile-first no dia a dia), validando o fluxo real antes da abertura pública como SaaS.

## Product Purpose

Dar controle financeiro mensal sem fricção pelo celular, respondendo duas perguntas centrais:
1. **Quanto dinheiro eu realmente tenho livre neste mês** depois de pagar tudo que é obrigatório (aluguel, faturas de cartão, contas fixas, mensalidades e parcelas)?
2. **Onde vale a pena investir o que sobra** mantendo alta liquidez (resgate imediato ou curto prazo, sem travar o dinheiro por anos)?

Sucesso significa o usuário abrir o app no celular em poucos segundos, saber sua folga real sem planilhas complexas e conseguir direcionar sobras para renda fixa líquida com cálculo líquido transparente (já descontando IR/IOF).

## Positioning

Diferente de apps financeiros genéricos focados apenas em categorizar gastos passados ou de corretoras que empurram produtos complexos de longo prazo, o **Sobra** conecta diretamente o **saldo livre pós-obrigações do mês** com um **plano prático e simulador líquido de investimentos de alta liquidez** calibrado por taxas reais do Banco Central (Selic, CDI e IPCA).

## Operating Context

- **Uso principal:** Celular (PWA instalável via "Adicionar à tela inicial" em Android e iOS), com acesso secundário em desktop.
- **Rotina:** Atualização de saldo base em conta, registro rápido de gastos diários/mensais/recorrentes/parcelados, conferência de contas obrigatórias pendentes, importação opcional de extratos/faturas CSV (formato C6 Bank) e simulação de aportes líquidos.
- **Infraestrutura ativa:** App publicado em `sobra-finance.vercel.app` (Next.js App Router + backend próprio + PostgreSQL no Neon via Prisma, sem Supabase).

## Capabilities and Constraints

- **Funcionalidades confirmadas:**
  - Autenticação própria (cadastro, login e sessão por cookie `HttpOnly`).
  - Cálculo automático mensal de saldo em conta, contas obrigatórias pagas/pendentes e **Disponível real do mês**.
  - Gestão de gastos diários, mensais, recorrentes e parcelados, além de importação de CSV do C6 Bank.
  - Carteira pessoal de investimentos, plano personalizado em 3 etapas focado em liquidez (D+0/D+1 e curto prazo pós-carência de 6 meses) e simulador líquido descontando IR regressivo, IOF (< 30 dias) e taxa da B3.
  - Consulta de Selic, CDI e IPCA 12m via API pública do Banco Central (SGS) no servidor (`/api/rates`), com fallback.
- **Restrições duráveis:**
  - Não usar Supabase (backend e banco sob controle próprio no Next.js + PostgreSQL/Prisma).
  - Conteúdo de investimentos deve sempre deixar claro caráter educacional/apoio à decisão (não recomendação formal de corretora).
  - Recomendações devem respeitar o critério central de liquidez (nunca sugerir travar reserva de emergência em ativos de longo prazo ou com carência).
- **Decisões em aberto (não inventar):**
  - Modelo final de monetização e preços do futuro SaaS público (ex.: limites do plano gratuito vs. pago).
  - Integração automática via Open Finance (**Meu Pluggy** para C6 Bank PF e outros bancos) planejada para Fase 2.

## Brand Commitments

- **Nome oficial:** **Sobra** (`sobra`).
- **Tagline:** *"Saiba exatamente quanto sobra no mês — e faça render sem prender seu dinheiro."*
- **Ativos confirmados:** Ícone vetorial oficial em `public/icon.svg` e componente `src/components/SobraLogo.tsx` (monograma geométrico "S" em fita entrelaçada).
- **Tom de voz:** Direto, simples e sem economês — clareza prática no dia a dia pelo celular, em português do Brasil (pt-BR).

## Evidence on Hand

- **Dados reais ao vivo:** Taxas Selic, CDI e IPCA 12m via Banco Central (SGS `432`, `4389`, `433`) em `src/app/api/rates/route.ts`.
- **Base pesquisada de investimentos líquidos:** Catálogo e motor de cálculo líquido (IR regressivo, IOF 1–29 dias, regra B3, carência LCI/LCA de 6 meses) em `src/lib/investmentResearch.ts`.
- **Ausências que não devem ser fabricadas:** Não há depoimentos de clientes, métricas de base de usuários, selos de imprensa ou preços comerciais definidos ainda.

## Product Principles

1. **Clareza antes de complexidade:** O número mais importante do mês ("quanto sobra livre após obrigatórias") deve ser entendido em 2 segundos no celular.
2. **Lançar em segundos, não em planilhas:** Registrar um gasto diário ou marcar uma conta como paga deve exigir o mínimo de toques possível.
3. **Liquidez e transparência fiscal primeiro:** Nunca apresentar rendimento bruto como ganho real — sempre descontar IR, IOF e carência de forma honesta.
4. **Controle próprio e privacidade:** Dados financeiros sob controle do próprio backend, sem dependência de plataformas bloqueadoras.
5. **Falar a língua de quem usa o dinheiro:** Zero jargão bancário desnecessário; explicar o porquê de cada alerta ou sugestão em português claro.
