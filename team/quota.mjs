// 額度量測與檢查。
//   node team/quota.mjs           量測一次（執行 claude -p），更新 team/quota.json 並印出結果
//   node team/quota.mjs --check   快取過期才量測，再依閾值印出 ok|soft|hard|unknown
//                                 結束碼：ok 0、soft 1、hard 2、unknown 3
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const teamDir = process.env.TEAM_DIR ?? path.dirname(fileURLToPath(import.meta.url));
const quotaFile = path.join(teamDir, 'quota.json');
const configFile = path.join(teamDir, 'config.json');

const config = { softStop: 0.55, hardStop: 0.7, staleMinutes: 5 };
try { Object.assign(config, JSON.parse(fs.readFileSync(configFile, 'utf8'))); } catch { /* 用預設值 */ }

function readCache() {
  try { return JSON.parse(fs.readFileSync(quotaFile, 'utf8')); } catch { return null; }
}

function measure() {
  const r = spawnSync('claude', ['-p', '--output-format', 'stream-json', '--verbose'], {
    input: '只回覆「好」一個字',
    encoding: 'utf8',
    shell: true,
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error || r.status !== 0) return null;
  let info = null;
  for (const line of r.stdout.split(/\r?\n/)) {
    if (!line.includes('rate_limit_event')) continue;
    try {
      const ev = JSON.parse(line);
      if (ev.type === 'rate_limit_event') info = ev.rate_limit_info;
    } catch { /* 略過 */ }
  }
  if (!info) return null;
  const w = info.unifiedWindows ?? {};
  const pick = (x) => (x ? { utilization: x.utilization ?? null, resetsAt: x.resetsAt ?? null, status: x.status ?? null } : null);
  const result = {
    updatedAt: new Date().toISOString(),
    status: info.status ?? null,
    fiveHour: pick(w.five_hour) ?? { utilization: null, resetsAt: info.resetsAt ?? null, status: info.status ?? null },
    sevenDay: pick(w.seven_day),
  };
  fs.writeFileSync(quotaFile, JSON.stringify(result, null, 2));
  return result;
}

function evaluate(q) {
  if (!q) return 'unknown';
  if (q.status && q.status !== 'allowed') return 'hard';
  const u = q.fiveHour?.utilization;
  if (typeof u !== 'number') return 'unknown';
  if (u >= config.hardStop) return 'hard';
  if (u >= config.softStop) return 'soft';
  return 'ok';
}

const check = process.argv.includes('--check');
let q = readCache();
const stale = !q || Date.now() - Date.parse(q.updatedAt) > config.staleMinutes * 60000;
if (!check || stale) q = measure() ?? (check ? null : q);

const level = evaluate(q);
console.log(JSON.stringify({ level, ...(q ?? {}) }));
process.exit({ ok: 0, soft: 1, hard: 2, unknown: 3 }[level]);
