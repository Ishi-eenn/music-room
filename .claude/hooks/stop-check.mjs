// 応答終了時に検査し、失敗していればClaudeに修正を求める。
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (input.stop_hook_active) process.exit(0); // 無限ループ防止: 差し戻しは1回だけ

const script = join(import.meta.dirname, '../../scripts/check.mjs');
const r = spawnSync(process.execPath, [script, '--fast'], { encoding: 'utf8' });
if (r.status !== 0) {
  console.error(r.stderr || r.stdout || String(r.error));
  process.exit(2);
}
