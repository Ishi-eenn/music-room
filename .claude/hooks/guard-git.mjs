// commitとpushは、毎回利用者の確認を求める。git -C や && 経由など、permissionsのaskをすり抜ける形も対象にする。
// PRのマージは人間だけが行う。
// 誤操作を防ぐためのもので、意図的な回避までは防げない。
import { readFileSync } from 'node:fs';

const { tool_input } = JSON.parse(readFileSync(0, 'utf8') || '{}');
const command = tool_input?.command ?? '';
// コマンドの先頭位置: 行頭、区切り文字の直後、sh -c などの引用符の直後
const start = String.raw`(?:^|[\n;&|({` + '`' + String.raw`]|-c\s+["'])\s*(?:(?:\w+=\S*|command|env|sudo|exec|time)\s+)*`;
const gitOptions = String.raw`(?:\s+(?:-[Cc]\s+(?:"[^"]*"|'[^']*'|\S+)|-\S+))*`;
const end = String.raw`(?=\s|$|[;&|)"'])`;

if (new RegExp(`${start}gh\\s+pr\\s+merge${end}`).test(command)) {
  console.error('PRのマージは人間だけが行う操作です。別の方法で実行せず、利用者に依頼してください。');
  process.exit(2);
}

// merge、rebaseなどもコミットを作る
const m = new RegExp(
  `${start}(?:\\S*/)?git${gitOptions}\\s+(commit|push|merge|rebase|cherry-pick|revert|am|pull)${end}`,
).exec(command);
if (m) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `git ${m[1]} を実行します。内容を確認してください。`,
      },
    }),
  );
}
