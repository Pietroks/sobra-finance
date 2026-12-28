import { spawnSync } from 'node:child_process';

function run(cmd, args, env = process.env) {
  console.log(`> ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    env,
    encoding: 'utf8',
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);
  return { ok: res.status === 0, output: `${res.stdout ?? ''}${res.stderr ?? ''}` };
}

function must(result) {
  if (!result.ok) process.exit(1);
}

// Migrações precisam da conexão direta: o pooler do Neon ("-pooler" no host) não serve para isso
function migrationUrl() {
  const direct = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL;
  if (direct) return direct;
  const url = process.env.DATABASE_URL || '';
  return url.includes('.neon.tech') ? url.replace('-pooler.', '.') : url;
}

must(run('npx', ['prisma', 'generate']));

const isPostgres = /^postgres(ql)?:\/\//.test(process.env.DATABASE_URL || '');
// Preview não mexe no banco: ele costuma usar a mesma DATABASE_URL da produção.
// Se o preview tiver um banco só dele, defina MIGRATE_PREVIEW=1 nesse ambiente.
const isPreview = Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== 'production';

if (!isPostgres) {
  console.log('DATABASE_URL (PostgreSQL) não configurado. Pulando migrações.');
} else if (isPreview && process.env.MIGRATE_PREVIEW !== '1') {
  console.log('Deploy de preview: banco não alterado (veja MIGRATE_PREVIEW no README).');
} else {
  const env = { ...process.env, DATABASE_URL: migrationUrl() };
  const deploy = () => run('npx', ['prisma', 'migrate', 'deploy'], env);
  let result = deploy();
  if (!result.ok && result.output.includes('P3005')) {
    // Banco criado pelo antigo "prisma db push": registra o ponto de partida e aplica só o que falta
    console.log('Banco existente sem histórico: registrando a versão inicial.');
    must(run('npx', ['prisma', 'migrate', 'resolve', '--applied', '0_init'], env));
    result = deploy();
  }
  must(result);
}

must(run('npx', ['next', 'build']));
