// 計算現在可以派出的任務。用法：node team/next.mjs
// 輸出 JSON：slotsBefore（派工前名額）、slotsLeft（派工後剩餘名額）、dispatch（可派出）、waiting（暫不派出與原因）。
// 規則：只派「待領取」或「暫停（額度）」且執行位置為雲端的任務；依賴全部完成；
// 合約欄位齊全；範圍不與進行中的任務或本次已選出的任務重疊；總數不超過 config.json 的 executors。
import { parse, code, taskFiles, loadConfig, listDeps } from './lib.mjs';

const config = loadConfig();
const tasks = taskFiles().map((file) => ({ code: code(file), f: parse(file) }));
const byCode = new Map(tasks.map((t) => [t.code, t.f]));

const norm = (p) => p.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
const scopes = (f) => (f['範圍'] ?? '').split(/[,，、\n]+/).map(norm).filter(Boolean);
const overlap = (a, b) => {
  if (!a.length || !b.length) return true;
  return a.some((x) => b.some((y) => x === '*' || y === '*' || x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`)));
};

const running = tasks.filter((t) => t.f['狀態'] === '進行中');
const taken = running.flatMap((t) => scopes(t.f));
const slotsBefore = Math.max(0, config.executors - running.length);
let slots = slotsBefore;
const dispatch = [];
const waiting = [];

for (const t of tasks) {
  const { f } = t;
  if (!['待領取', '暫停（額度）'].includes(f['狀態'])) continue;
  const why = [];
  if (f['執行位置'] !== '雲端') why.push('執行位置不是雲端');
  const missing = ['範圍', '目標', '交付物格式', '驗收條件'].filter((k) => !f[k]);
  if (missing.length) why.push(`缺少 ${missing.join('、')}`);
  if (f['架構'] === 'agent-team' && f['核准'] !== '是') why.push('agent-team 需使用者核准');
  for (const d of listDeps(f)) {
    if (!byCode.has(d)) why.push(`依賴 ${d} 不存在`);
    else if (byCode.get(d)['狀態'] !== '完成') why.push(`依賴 ${d} 未完成`);
  }
  if (!why.length && overlap(scopes(f), taken)) why.push('範圍與進行中或已選出的任務重疊');
  if (!why.length && slots <= 0) why.push('沒有剩餘名額');
  if (why.length) { waiting.push({ code: t.code, reasons: why }); continue; }
  dispatch.push({ code: t.code, resume: f['狀態'] === '暫停（額度）', scope: scopes(f), goal: f['目標'] });
  taken.push(...scopes(f));
  slots--;
}

console.log(JSON.stringify({ executors: config.executors, running: running.map((t) => t.code), slotsBefore, slotsLeft: slots, dispatch, waiting }, null, 2));
