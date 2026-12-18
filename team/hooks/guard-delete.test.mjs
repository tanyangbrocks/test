// 執行：node team/hooks/guard-delete.test.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'guard-delete.mjs');

function run(payload) {
  const r = spawnSync('node', [script], { input: JSON.stringify(payload), encoding: 'utf8' });
  return { code: r.status, out: r.stdout };
}

const block = [
  'rm file.txt',
  'rm -rf /tmp/x',
  'ls && rm a.txt',
  'echo hi | xargs rm',
  'rmdir build',
  'git clean -fd',
  'find . -name "*.tmp" -delete',
  'git push --force origin main',
  'git push -f',
  'git push origin --delete feature',
  'git push origin :feature',
  'git reset --hard HEAD~1',
  'cd x; rm -r y',
  'sudo rm -rf z',
  'bash -c "rm a"',
  'echo $(rm a)',
  'git -C repo push --force',
];
const allow = [
  'git rm old.txt',
  'git rm -r docs/old',
  'echo "rm is dangerous"',
  'ls rmdir-notes.txt',
  'cat farm.txt',
  'git push origin main',
  'git push',
  'git push -u origin feature',
  'git reset --soft HEAD~1',
  'git status && git log | head',
  'find . -name "*.md"',
  'grep -r "git clean" docs',
  'node team/quota.mjs --check',
  'git commit -m "remove rm usage"',
];

let fail = 0;
function check(name, cond) { if (!cond) { fail++; console.log('失敗：' + name); } }

for (const c of block) {
  const r = run({ tool_name: 'Bash', tool_input: { command: c } });
  let ok = false;
  try { const j = JSON.parse(r.out); ok = r.code === 0 && j.hookSpecificOutput.permissionDecision === 'deny' && j.hookSpecificOutput.hookEventName === 'PreToolUse' && !!j.hookSpecificOutput.permissionDecisionReason; } catch {}
  check('應擋：' + c, ok);
}
for (const c of allow) {
  const r = run({ tool_name: 'Bash', tool_input: { command: c } });
  check('應放行：' + c, r.code === 0 && r.out === '');
}
{
  const r = run({ tool_name: 'Read', tool_input: { command: 'rm x' } });
  check('非 Bash 放行', r.code === 0 && r.out === '');
  const r2 = spawnSync('node', [script], { input: 'not json', encoding: 'utf8' });
  check('壞輸入放行', r2.status === 0 && r2.stdout === '');
}

const total = block.length + allow.length + 2;
console.log(`${total - fail}/${total} 通過（擋 ${block.length}、放行 ${allow.length}、其他 2）`);
process.exit(fail ? 1 : 0);
