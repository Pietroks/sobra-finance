import { execSync } from 'node:child_process';

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

run('npx prisma generate');

const dbUrl = process.env.DATABASE_URL || '';
if (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://')) {
  console.log('DATABASE_URL (PostgreSQL) detectado — sincronizando tabelas com Prisma...');
  run('npx prisma db push --skip-generate');
} else {
  console.log('Aviso: DATABASE_URL PostgreSQL não configurado ainda. Pulando prisma db push.');
}

run('npx next build');
