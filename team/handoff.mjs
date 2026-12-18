// 交棒給雲端的前置檢查與接收。環境變數 TEAM_DIR 可指定 team 目錄（測試用），git 指令在目前工作目錄執行。
//
// 用法一：node team/handoff.mjs <任務代號>
//   檢查項：任務檔存在且通過 validate.mjs、狀態不是「完成」、分支不是 main/master、
//   team/ 與 docs/ 沒有未 commit 的修改、HEAD 與上游（@{u}）相同（已 push）、範本 team/cloud-handoff-prompt.md 存在。
//   輸出 JSON：{ ok, problems[], warnings[], createSession: { title, source_url, source_revision, outcome_branch, prompt } }
//   有問題時 ok 為 false、結束碼 1（createSession 仍盡量輸出）。
//   prompt 為範本內容，{{TASK}} 換成任務代號、{{BRANCH}} 換成分支名。source_url 會去掉帳密。
//
// 用法二：node team/handoff.mjs --check <任務代號> [--branch 分支]
//   git fetch origin <分支>（分支預設取任務檔「分支」欄位，沒有則取目前分支），
//   讀 origin/<分支> 上的任務檔，印出狀態、已完成、下一步、卡住的事；
//   若有 team/reports/<代號>.md 印出前 30 行；印出該分支 decisions.md 中狀態為「待回覆」的條目標題。
//   fetch 失敗印出錯誤、結束碼 2；其他找不到的情況結束碼 1。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { teamDir, tasksDir, KEYS, parse } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const out = (r) => (r.status === 0 ? r.stdout.trim() : null);

function currentBranch() {
  return out(git('rev-parse', '--abbrev-ref', 'HEAD'));
}

function parseText(text) {
  const fields = {};
  let cur = null;
  for (const line of text.split(/\r?\n/).slice(1)) {
    const m = line.match(/^([^：\s]+)：(.*)$/);
    if (m && KEYS.includes(m[1])) { cur = m[1]; fields[cur] = m[2].trim(); }
    else if (cur) fields[cur] = `${fields[cur]}\n${line}`.trim();
  }
  return fields;
}

function cleanUrl(raw) {
  const warnings = [];
  if (!raw) return { url: '', warnings };
  let url = raw;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      u.username = '';
      u.password = '';
      url = u.toString().replace(/\/$/, '');
    } catch { /* 保持原樣 */ }
  }
  if (!/^https:\/\/github\.com\//i.test(url)) warnings.push(`remote 不是 https 的 GitHub 網址：${url}`);
  return { url, warnings };
}

function runPre(code) {
  const problems = [];
  const warnings = [];
  const taskFile = path.join(tasksDir, `${code}.md`);
  let fields = null;
  if (!fs.existsSync(taskFile)) {
    problems.push(`任務檔不存在：${taskFile}`);
  } else {
    fields = parse(taskFile);
    const v = spawnSync(process.execPath, [path.join(here, 'validate.mjs'), taskFile], { encoding: 'utf8', env: process.env });
    if (v.status !== 0) problems.push(`任務檔驗證未通過：${(v.stdout + v.stderr).trim().replace(/\s*\n\s*/g, '；')}`);
    if (fields['狀態'] === '完成') problems.push('任務狀態已是「完成」');
  }

  const branch = currentBranch();
  if (!branch) problems.push('無法取得目前 git 分支（不在 git repo 內？）');
  else if (branch === 'main' || branch === 'master') problems.push(`目前在 ${branch} 分支，請改用工作分支`);

  const st = git('status', '--porcelain', '--', teamDir, path.join(teamDir, '..', 'docs'));
  if (st.status !== 0) problems.push(`git status 失敗：${st.stderr.trim()}`);
  else if (st.stdout.trim()) problems.push(`team/ 或 docs/ 有未 commit 的修改：${st.stdout.trim().split('\n').join('；')}`);

  const up = git('rev-parse', '--verify', '--quiet', '@{u}');
  if (up.status !== 0) problems.push('目前分支沒有上游分支（尚未 push）');
  else {
    const head = out(git('rev-parse', 'HEAD'));
    if (head !== up.stdout.trim()) problems.push('HEAD 與上游分支不同，尚未 push 或需要同步');
  }

  const tpl = path.join(teamDir, 'cloud-handoff-prompt.md');
  let prompt = '';
  if (!fs.existsSync(tpl)) problems.push(`範本不存在：${tpl}`);
  else prompt = fs.readFileSync(tpl, 'utf8').replaceAll('{{TASK}}', code).replaceAll('{{BRANCH}}', branch ?? '');

  const { url, warnings: w } = cleanUrl(out(git('remote', 'get-url', 'origin')));
  warnings.push(...w);
  if (!url) problems.push('取不到 origin 的網址');

  const createSession = { title: `cloud-${code}`, source_url: url, source_revision: branch ?? '', outcome_branch: branch ?? '', prompt };
  const ok = problems.length === 0;
  console.log(JSON.stringify({ ok, problems, warnings, createSession }, null, 2));
  process.exit(ok ? 0 : 1);
}

function runCheck(code, branchArg) {
  let branch = branchArg;
  if (!branch) {
    const local = path.join(tasksDir, `${code}.md`);
    branch = (fs.existsSync(local) ? parse(local)['分支'] : '') || currentBranch();
  }
  if (!branch) { console.error('錯誤：無法決定分支，請用 --branch 指定'); process.exit(1); }

  const f = git('fetch', 'origin', branch);
  if (f.status !== 0) {
    console.error(`錯誤：git fetch origin ${branch} 失敗\n${(f.stderr || f.stdout).trim()}`);
    process.exit(2);
  }
  const top = out(git('rev-parse', '--show-toplevel'));
  const rel = (p) => path.relative(top, p).split(path.sep).join('/');
  const show = (p) => out(git('show', `origin/${branch}:${rel(p)}`));

  console.log(`分支：origin/${branch}`);
  const taskText = show(path.join(tasksDir, `${code}.md`));
  if (taskText === null) {
    console.log(`origin/${branch} 上找不到任務檔 ${code}.md`);
    process.exit(1);
  }
  const t = parseText(taskText);
  for (const k of ['狀態', '已完成', '下一步', '卡住的事']) console.log(`${k}：${t[k] || '（空）'}`);

  const report = show(path.join(teamDir, 'reports', `${code}.md`));
  if (report === null) console.log('\n報告：origin 分支上沒有 reports/' + `${code}.md`);
  else console.log(`\n報告（前 30 行）\n${report.split(/\r?\n/).slice(0, 30).join('\n')}`);

  const dec = show(path.join(teamDir, 'decisions.md'));
  const pending = [];
  if (dec) {
    for (const block of dec.split(/^## /m).slice(1)) {
      if (/^狀態：\s*待回覆\s*$/m.test(block)) pending.push(block.split(/\r?\n/)[0]);
    }
  }
  console.log('\n待回覆的決策');
  console.log(pending.length ? pending.map((p) => `  ${p}`).join('\n') : '  （沒有）');
}

const args = process.argv.slice(2);
if (args[0] === '--check') {
  const rest = args.slice(1);
  const bi = rest.indexOf('--branch');
  const branch = bi >= 0 ? rest[bi + 1] : undefined;
  const code = rest.find((a, i) => !a.startsWith('--') && (bi < 0 || i !== bi + 1));
  if (!code) { console.error('用法：node team/handoff.mjs --check <任務代號> [--branch 分支]'); process.exit(1); }
  runCheck(code, branch);
} else if (args[0] && !args[0].startsWith('--')) {
  runPre(args[0]);
} else {
  console.error('用法：node team/handoff.mjs <任務代號> | --check <任務代號> [--branch 分支]');
  process.exit(1);
}
