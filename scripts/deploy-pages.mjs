// Publica UM ambiente por vez no GitHub Pages (branch gh-pages):
//   node scripts/deploy-pages.mjs qualidade  → só a pasta /qualidade/, a partir do ramo qualidade
//   node scripts/deploy-pages.mjs producao   → só a raiz do site, a partir do ramo main
import { execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkSite } from './site-check.mjs';
const env = process.argv[2];
const targets = { qualidade: { branch: 'qualidade', dir: 'dist-qualidade' }, producao: { branch: 'main', dir: 'dist' } };
const target = targets[env];
if (!target) throw Error('Informe o ambiente: qualidade ou producao.');
const root = resolve(import.meta.dirname, '..');
const dist = join(root, target.dir);
if (!existsSync(join(dist, 'index.html'))) throw Error('Execute o build do ambiente primeiro.');
checkSite(dist, env);
const run = (args, cwd) => execFileSync('git', ['-c', 'safe.directory=' + cwd.replaceAll('\\', '/'), ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const branch = run(['branch', '--show-current'], root);
if (branch !== target.branch) throw Error(`${env} só publica do ramo ${target.branch} (atual: ${branch}).`);
if (run(['status', '--porcelain'], root)) throw Error('Há mudanças sem commit. Faça o commit antes de publicar.');
run(['fetch', 'origin', branch], root);
if (run(['rev-parse', 'HEAD'], root) !== run(['rev-parse', 'origin/' + branch], root)) throw Error(`O ramo ${branch} não está igual ao do GitHub. Faça o push antes de publicar.`);
const commit = run(['rev-parse', '--short', 'HEAD'], root);
const remote = run(['remote', 'get-url', 'origin'], root);
const checkout = mkdtempSync(join(tmpdir(), 'capela-pages-'));
try {
  run(['clone', '--branch', 'gh-pages', '--single-branch', remote, checkout], root);
  run(['config', 'user.name', run(['config', 'user.name'], root)], checkout);
  run(['config', 'user.email', run(['config', 'user.email'], root)], checkout);
  const dest = env === 'qualidade' ? join(checkout, 'qualidade') : checkout;
  // Qualidade: troca tudo, MENOS os pacotes antigos de assets/ (18/12/2026). Quem estava com o app
  // aberto durante a publicação continua abrindo as telas; a Produção já não apagava nada.
  if (env === 'qualidade' && existsSync(dest))
    for (const f of readdirSync(dest)) if (f !== 'assets') rmSync(join(dest, f), { recursive: true, force: true });
  cpSync(dist, dest, { recursive: true });
  run(['add', '-A'], checkout);
  const changed = run(['diff', '--cached', '--name-only'], checkout).split('\n').filter(Boolean);
  const wrong = changed.filter((f) => f.startsWith('qualidade/') !== (env === 'qualidade'));
  if (wrong.length) throw Error('Publicação cancelada: mexeria em arquivos do outro ambiente: ' + wrong.join(', '));
  if (!changed.length) console.log('Nada novo para publicar.');
  else {
    run(['commit', '-m', `Publica ${env} (${commit})`], checkout);
    run(['push', 'origin', 'gh-pages'], checkout);
    console.log(`${env} publicada (${commit}): ${changed.length} arquivo(s).`);
  }
} finally { rmSync(checkout, { recursive: true, force: true }); }
