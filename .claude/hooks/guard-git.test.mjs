import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

// コマンドは実行せず、hookの判定だけを確かめる
const decide = (command) => {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, 'guard-git.mjs')], {
    input: JSON.stringify({ tool_input: { command } }),
    encoding: 'utf8',
  });
  if (r.status === 2) return 'deny';
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : 'none';
};

const cases = {
  ask: [
    'git commit -m x',
    'git push',
    'cd a && git -C "b c" push origin main',
    'git -c user.name=x commit',
    'FOO=1 git commit',
    'sh -c "git push"',
    'x=$(git push)',
    '/usr/bin/git push',
    'git --no-pager commit',
    'git pull',
  ],
  deny: ['gh pr merge 1'],
  none: [
    'git status',
    'git add a.txt',
    'git log --grep commit',
    'git log -- push',
    'git merge-base a b',
    'grep -r "git commit" docs',
  ],
};

for (const [expected, commands] of Object.entries(cases)) {
  for (const command of commands) {
    test(`${expected}: ${command}`, () => assert.equal(decide(command), expected));
  }
}
