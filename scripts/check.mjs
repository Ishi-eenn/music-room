// プロジェクトの検査。人間、hook、CIのすべてがこれを使う。
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const root = join(import.meta.dirname, '..');
process.chdir(root);
const fast = process.argv.includes('--fast');
const errors = [];

const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.expo', 'Pods']);
const isEnv = (f) => /^\.env(\..+)?$/.test(basename(f)) && basename(f) !== '.env.example';
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name)) return [];
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path) : e.isFile() ? [path] : [];
  });

// 1. コミットしてはいけないファイル
const inGit = existsSync('.git');
if (inGit) {
  for (const f of git('ls-files', '-z')) {
    if (isEnv(f)) errors.push(`${f}: .envがgitに登録されています。git rm --cached で外してください`);
    if (/(^|\/)(node_modules|Pods)\//.test(f)) errors.push(`${f}: 外部ライブラリがgitに登録されています`);
  }
}

// 2. 秘密情報の混入(値は出力しない)
const SECRETS = [
  ['秘密鍵', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWSキー', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google APIキー', /\bAIza[\w-]{35}/],
  ['Googleクライアントシークレット', /\bGOCSPX-[\w-]{20,}/],
  ['GitHubトークン', /\b(gh[pousr]_\w{36,}|github_pat_\w{40,})/],
  ['直書きの秘密情報', /(secret|password|api_?key|token)["']?\s*[:=]\s*["'][A-Za-z0-9+/_-]{24,}["']/i],
];
const files = inGit ? git('ls-files', '-z', '-co', '--exclude-standard') : walk('.');
for (const f of files) {
  if (isEnv(f) || !existsSync(f) || !statSync(f).isFile() || statSync(f).size > 2_000_000) continue;
  const text = readFileSync(f, 'utf8');
  // 設計ルール: Spotifyを呼ぶのはmusic/だけ
  if (/^apps\/.*\.[jt]sx?$/.test(f) && !f.startsWith('apps/api/src/music/') && /(api|accounts)\.spotify\.com/.test(text)) {
    errors.push(`${f}: Spotifyの呼び出しは apps/api/src/music/ に置き、MusicProvider経由で使ってください`);
  }
  if (text.includes('\0')) continue;
  text.split('\n').forEach((line, i) => {
    for (const [name, re] of SECRETS) {
      if (re.test(line)) errors.push(`${f}:${i + 1}: ${name}の疑い。.envに移してください`);
    }
    if (basename(f) === '.env.example' && /^\w*(SECRET|PASSWORD|TOKEN|KEY)\w*=\s*\S/.test(line)) {
      errors.push(`${f}:${i + 1}: .env.exampleに秘密の値を書かないでください`);
    }
  });
}

// 3. 要件表: doneには実在する証拠が必要
const ids = new Set();
readFileSync('docs/requirements.md', 'utf8').split('\n').forEach((line, i) => {
  if (!/^\|\s*[A-Z]+-\d+\s*\|/.test(line)) return;
  const at = `docs/requirements.md:${i + 1}`;
  const [, id, , status, evidence = ''] = line.split('|').map((s) => s.trim());
  if (ids.has(id)) errors.push(`${at}: ${id}が重複しています`);
  ids.add(id);
  if (!['todo', 'doing', 'done'].includes(status)) errors.push(`${at}: ${id}の状態「${status}」は不正です`);
  if (status !== 'done') return;
  const paths = [...evidence.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  if (!paths.length) errors.push(`${at}: ${id}はdoneですが証拠がありません`);
  for (const p of paths) if (!existsSync(p)) errors.push(`${at}: ${id}の証拠 ${p} が存在しません`);
});
if (!ids.size) errors.push('docs/requirements.md: 要件が1件も見つかりません');

// hookの判定テスト
const hooks = spawnSync(process.execPath, ['--test', '.claude/hooks/guard-git.test.mjs'], { encoding: 'utf8' });
if (hooks.status !== 0) errors.push(`hookのテストが失敗:\n${hooks.stdout.slice(-3000)}`);

// 4. アプリの検査。3つのscriptを必須とし、互いに独立なので並列で実行する
const run = (name) =>
  new Promise((resolve) => {
    const p = spawn('npm', ['run', '--silent', name]);
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('error', (e) => resolve(`npm run ${name} を起動できません: ${e.message}`));
    p.on('close', (code) =>
      resolve(code === 0 ? null : `npm run ${name} が失敗:\n${out.trim().slice(-6000)}`),
    );
  });
if (existsSync('package.json')) {
  const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts ?? {};
  const names = ['lint', 'typecheck', 'test'];
  for (const n of names) if (!scripts[n]) errors.push(`package.json: scripts.${n} がありません`);
  const targets = names.filter((n) => scripts[n] && !(fast && n === 'test'));
  errors.push(...(await Promise.all(targets.map(run))).filter(Boolean));
}

if (errors.length) {
  console.error(`検査に失敗 (${errors.length}件)\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`検査OK (要件${ids.size}件${fast ? '、テストは省略' : ''})`);
