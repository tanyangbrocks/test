// 任務檔共用的解析函式。檔名即任務代號。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const teamDir = process.env.TEAM_DIR ?? path.dirname(fileURLToPath(import.meta.url));
export const tasksDir = path.join(teamDir, 'tasks');

export const KEYS = ['負責人', '執行位置', '狀態', '範圍', '依賴', '目標', '交付物格式', '驗收條件',
  '架構', '架構理由', '核准', 'do_not_ship', '已完成', '下一步', '分支', '卡住的事', '最後更新'];

export function parse(file) {
  const fields = {};
  let cur = null;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).slice(1)) {
    const m = line.match(/^([^：\s]+)：(.*)$/);
    if (m && KEYS.includes(m[1])) { cur = m[1]; fields[cur] = m[2].trim(); }
    else if (cur) fields[cur] = `${fields[cur]}\n${line}`.trim();
  }
  return fields;
}

export const code = (file) => path.basename(file, '.md');

export function taskFiles() {
  return fs.existsSync(tasksDir)
    ? fs.readdirSync(tasksDir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((f) => path.join(tasksDir, f))
    : [];
}

export function loadConfig() {
  const config = { executors: 4, softStop: 0.55, hardStop: 0.7, staleMinutes: 5 };
  try { Object.assign(config, JSON.parse(fs.readFileSync(path.join(teamDir, 'config.json'), 'utf8'))); } catch { /* 預設值 */ }
  return config;
}

export const listDeps = (f) => (f['依賴'] ?? '').split(/[,，、\s]+/).filter((d) => d && d !== '無');
