// 驗證任務檔的合約。用法：node team/validate.mjs [任務檔路徑...]
// 不給路徑時檢查 team/tasks/ 內全部任務（檔名以 _ 開頭的範本除外）。檔名即任務代號。
// 有錯誤時結束碼為 1。環境變數 TEAM_DIR 可指定 team 目錄（測試用）。
import { parse, code, taskFiles, tasksDir, listDeps } from './lib.mjs';
import path from 'node:path';

const STATUS = ['待領取', '進行中', '等使用者決定', '待本機測試', '暫停（額度）', '完成'];
const PLACE = ['雲端', '本機測試'];
const STARTED = ['進行中', '待本機測試', '完成'];

const all = taskFiles();
const targets = process.argv.length > 2 ? process.argv.slice(2) : all;
const byCode = new Map(all.map((f) => [code(f), parse(f)]));

let bad = 0;
for (const file of targets) {
  const f = parse(file);
  const errors = [];
  for (const k of ['執行位置', '狀態', '範圍', '目標', '交付物格式', '驗收條件']) {
    if (!f[k]) errors.push(`缺少「${k}」`);
  }
  if (f['狀態'] && f['狀態'] !== '待領取' && !f['負責人']) errors.push('缺少「負責人」');
  if (f['狀態'] && !STATUS.includes(f['狀態'])) errors.push(`狀態「${f['狀態']}」不在允許值內`);
  if (f['執行位置'] && !PLACE.includes(f['執行位置'])) errors.push(`執行位置「${f['執行位置']}」不在允許值內`);
  if (f['do_not_ship'] && !['是', '否'].includes(f['do_not_ship'])) errors.push('do_not_ship 只能是「是」或「否」');

  if (f['架構']) {
    if (!['單一代理', '子代理', '並行執行者', '流水線', 'agent-team'].includes(f['架構'])) errors.push(`架構「${f['架構']}」不在允許值內`);
    if (!f['架構理由']) errors.push('有「架構」時必須填「架構理由」');
    if (f['架構'] === 'agent-team' && STARTED.includes(f['狀態']) && f['核准'] !== '是') errors.push('架構為 agent-team 但未經使用者核准');
  }
  if (f['狀態'] === '完成') {
    if (!f['已完成']) errors.push('狀態為完成但「已完成」是空的');
    if (f['do_not_ship'] === '是') errors.push('do_not_ship 為「是」，不可標為完成');
  }
  if (STARTED.includes(f['狀態'])) {
    for (const dep of listDeps(f)) {
      const d = byCode.get(dep);
      if (!d) errors.push(`依賴的任務 ${dep} 不存在`);
      else if (d['狀態'] !== '完成') errors.push(`依賴的任務 ${dep} 尚未完成（${d['狀態'] || '無狀態'}）`);
    }
  }
  if (errors.length) {
    bad++;
    console.log(`✗ ${code(file)}`);
    for (const e of errors) console.log(`    ${e}`);
  } else {
    console.log(`✓ ${code(file)}`);
  }
}
if (!targets.length) console.log('（沒有任務）');
process.exit(bad ? 1 : 0);
