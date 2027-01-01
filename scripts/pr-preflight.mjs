// PRを作れる状態かを確認する。変更は行わない(リモート情報の取得のみ)。
import { spawnSync } from 'node:child_process';

const run = (cmd, ...args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 30_000 });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
};
const stop = (message) => {
  console.error(`PRを作成できません: ${message}`);
  process.exit(1);
};

if (!run('git', 'rev-parse', '--is-inside-work-tree').ok) stop('gitリポジトリではありません');
if (!run('git', 'remote', 'get-url', 'origin').ok) stop('リモートのoriginがありません');
if (!run('git', 'fetch', '--quiet', 'origin').ok) stop('originから取得できません');

const branch = run('git', 'branch', '--show-current').out;
const base =
  run('git', 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD').out.replace(/^origin\//, '') || 'main';
if (!run('git', 'rev-parse', '--verify', `origin/${base}`).ok) stop(`origin/${base} がありません`);
if (!branch) stop('ブランチ上にいません');
if (branch === base) stop(`${base} にいます。作業用のブランチを作ってください`);
if (run('git', 'status', '--porcelain').out) stop('コミットしていない変更があります。commitしてください');
if (!run('git', 'rev-parse', '--verify', `origin/${branch}`).ok) stop(`git push -u origin ${branch} を実行してください`);
if (run('git', 'rev-parse', 'HEAD').out !== run('git', 'rev-parse', `origin/${branch}`).out) {
  stop('ローカルとリモートのコミットが違います。pushまたは同期してください');
}
if (run('git', 'rev-list', '--count', `origin/${base}..HEAD`).out === '0') stop(`${base} との差分がありません`);

console.log(JSON.stringify({ base, branch, head: run('git', 'rev-parse', 'HEAD').out }));
