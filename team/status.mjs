// 印出目前任務、待回覆決策與額度。用法：node team/status.mjs
// 環境變數 TEAM_DIR 可指定 team 目錄（測試用）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const teamDir = process.env.TEAM_DIR ?? path.dirname(fileURLToPath(import.meta.url));
const field = (text, name) => text.match(new RegExp(`^${name}：(.*)$`, 'm'))?.[1].trim() ?? '';

console.log('任務');
const tasksDir = path.join(teamDir, 'tasks');
const files = fs.existsSync(tasksDir)
  ? fs.readdirSync(tasksDir).filter((f) => f.endsWith('.md') && !f.startsWith('_'))
  : [];
if (!files.length) console.log('  （沒有任務）');
for (const f of files) {
  const t = fs.readFileSync(path.join(tasksDir, f), 'utf8');
  const title = t.split(/\r?\n/)[0].replace(/^#\s*/, '');
  console.log(`  ${title}`);
  console.log(`    負責人：${field(t, '負責人') || '無'}｜${field(t, '執行位置')}｜${field(t, '狀態')}`);
  const next = field(t, '下一步');
  if (next) console.log(`    下一步：${next}`);
}

console.log('\n待回覆的決策');
const decFile = path.join(teamDir, 'decisions.md');
const pending = [];
if (fs.existsSync(decFile)) {
  for (const block of fs.readFileSync(decFile, 'utf8').split(/^## /m).slice(1)) {
    if (field(block, '狀態') === '待回覆') pending.push(block.split(/\r?\n/)[0]);
  }
}
console.log(pending.length ? pending.map((p) => `  ${p}`).join('\n') : '  （沒有）');

console.log('\n額度');
try {
  const q = JSON.parse(fs.readFileSync(path.join(teamDir, 'quota.json'), 'utf8'));
  const pct = (x) => (typeof x?.utilization === 'number' ? `${Math.round(x.utilization * 100)}%` : '未知');
  const reset = (x) => (x?.resetsAt ? new Date(x.resetsAt * 1000).toLocaleString('zh-TW') : '未知');
  console.log(`  5 小時 ${pct(q.fiveHour)}，重置 ${reset(q.fiveHour)}`);
  console.log(`  7 天 ${pct(q.sevenDay)}，重置 ${reset(q.sevenDay)}`);
  console.log(`  更新於 ${q.updatedAt}`);
} catch {
  console.log('  （沒有快取，執行 node team/quota.mjs 量測）');
}
