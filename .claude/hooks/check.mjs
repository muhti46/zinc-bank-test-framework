/* eslint-disable no-undef */
// Claude Code "Stop" kancası: Claude işi bitirmeden önce projenin kontrollerini çalıştırır.
// Yalnızca kod son başarılı kontrolden beri değiştiyse çalışır (.md dosyaları sayılmaz).
// Hata varsa Claude'u bir kez geri çevirir; ikinci kez engellemez, sadece uyarır.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHECKS = ["npm run typecheck"];
const DIR = '.';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cwd = join(root, DIR);
const git = (args, input) =>
  execFileSync('git', args, { cwd: root, input, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] });

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { /* girdi yoksa varsayılanlarla devam */ }

// Bağımlılıklar kurulu değilse kontrol anlamsız olur.
if (!existsSync(join(cwd, 'node_modules'))) process.exit(0);

let state, stateFile, clean;
try {
  const noDocs = ['--', '.', ':(exclude)*.md'];
  const untracked = git(['ls-files', '-o', '--exclude-standard', ...noDocs]);
  const diff = git(['diff', 'HEAD', ...noDocs]);
  clean = !untracked && !diff;
  state = createHash('sha256')
    .update(git(['ls-tree', '-r', 'HEAD']).split('\n').filter((l) => !l.endsWith('.md')).join('\n'))
    .update(diff)
    .update(untracked && git(['hash-object', '--stdin-paths'], untracked))
    .update(untracked)
    .digest('hex');
  stateFile = resolve(root, git(['rev-parse', '--git-path', 'claude-check-state']).trim());
} catch {
  process.exit(0);
}

const last = existsSync(stateFile) ? readFileSync(stateFile, 'utf8') : null;
if (last === state) process.exit(0);
if (last === null && clean) {
  writeFileSync(stateFile, state);
  process.exit(0);
}

for (const command of CHECKS) {
  const r = spawnSync(command, { cwd, shell: true, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CI: '1' } });
  if (r.status === 0) continue;
  const tail = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
  if (input.stop_hook_active) {
    console.log(JSON.stringify({ systemMessage: `Kontrol hâlâ başarısız: ${command}` }));
    process.exit(0);
  }
  console.error(`Kontrol başarısız: ${command}\n${tail}\n\nKodu düzelt; testi zayıflatma veya silme. Düzeltilemiyorsa nedenini kullanıcıya açıkça söyle.`);
  process.exit(2);
}
writeFileSync(stateFile, state);
