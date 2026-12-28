# Sobra

App web instalável (PWA) que mostra quanto sobra no mês depois das contas obrigatórias e ajuda a investir essa sobra com liquidez. Publicado em [sobra-finance.vercel.app](https://sobra-finance.vercel.app).

**Tecnologias:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Prisma 6 e PostgreSQL (Neon). Autenticação própria, sem Supabase.

## Rodar no computador

Precisa de Node.js 22 e de um PostgreSQL **só para desenvolvimento** (um branch do Neon serve). Não use o banco de produção.

```bash
cp .env.example .env      # preencha DATABASE_URL e AUTH_SECRET
npm install
npx prisma migrate deploy # cria as tabelas
npm run dev
```

Abra `http://localhost:3000`, ou `http://SEU-IP-LOCAL:3000` no celular pelo mesmo Wi-Fi.

| Comando | O que faz |
|---|---|
| `npm test` | Testes de cálculo, CSV, projeção e cópia de segurança |
| `npm run typecheck` | Confere os tipos |
| `npm run db:migrate` | Cria uma migração depois de mudar `prisma/schema.prisma` |
| `npm run db:studio` | Abre o banco no navegador |

## Variáveis de ambiente

| Nome | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão com o PostgreSQL |
| `AUTH_SECRET` | Recomendada | Assina as sessões. Sem ela, o app gera um segredo e guarda no banco |
| `CRON_SECRET` | Recomendada | Impede que outras pessoas acionem a rotina de notificações |
| `DATABASE_URL_UNPOOLED` | Não | Conexão direta para as migrações |
| `MIGRATE_PREVIEW` | Não | `1` só se os previews tiverem um banco próprio |

## Banco de dados e deploy

O build (`scripts/vercel-build.mjs`) aplica as migrações de `prisma/migrations` **apenas em produção**. Previews não alteram o banco.

No primeiro deploy sobre um banco criado pelo antigo `prisma db push`, o script registra a versão inicial (`0_init`) e aplica só o que falta. Nenhum dado é apagado.

Não use `prisma db push` em produção: ele muda o banco sem deixar histórico.

## Onde fica cada coisa

- `src/lib/financeMath.ts`: saldo, sobra, atrasos, projeção e gasto por dia
- `src/lib/health.ts`: índice de saúde financeira e fechamento do mês
- `src/lib/csvC6.ts`: leitura de extrato e fatura em CSV
- `src/lib/investmentResearch.ts`: opções de investimento, IR, IOF e rendimento líquido
- `src/lib/backup.ts`: validação da cópia de segurança
- `src/app/api`: rotas do servidor
- `src/components`: telas

Veja também `PRODUCT.md` (produto) e `DESIGN.md` (visual).
