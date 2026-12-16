# Sobra — Controle Financeiro & Investimentos Líquidos (Next.js + SQLite)

Aplicativo web instalável (PWA) feito em **Next.js (App Router) + TypeScript + Tailwind CSS + Backend próprio em Next.js + Prisma (SQLite)**, sem Supabase.

## Como rodar no seu computador e acessar no celular

```bash
npm install
npm run db:push
npm run dev
```

O servidor inicia em `http://0.0.0.0:3000`. Abra `http://SEU-IP-LOCAL:3000` no celular (no mesmo Wi-Fi) para criar sua conta e testar.

## O que está incluso no backend Next.js
- **Autenticação própria:** `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` com senha criptografada (`bcryptjs`) e cookie seguro `HttpOnly` (JWT via `jose`).
- **Banco SQLite local (`prisma/dev.db`):** tabelas `User`, `Transaction`, `RecurringBill` e `Investment`.
- **Taxas do Banco Central ao vivo no servidor:** `/api/rates` (Selic, CDI e IPCA 12m via SGS/BCB com cache de 6h).
- **Pronto para nuvem:** para hospedar online depois (Vercel/Railway/VPS), basta apontar `DATABASE_URL` no `.env` para um banco na nuvem (Turso ou PostgreSQL) e definir um `AUTH_SECRET` forte.
