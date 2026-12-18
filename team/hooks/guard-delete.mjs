#!/usr/bin/env node
// PreToolUse hook：擋下 Bash 裡直接刪除或不可逆的指令。只用 Node 內建模組。
// 命中時輸出 deny 的 JSON；其餘不輸出、結束碼 0。放行 git rm。

// 把指令字串拆成多個簡單指令，每個簡單指令是字詞陣列。
// 分隔符號（引號外）：| || & && ; 與換行。
export function splitCommands(input) {
  const cmds = [];
  let words = [];
  let cur = '';
  let has = false;
  let quote = null;
  const pushWord = () => { if (has) words.push(cur); cur = ''; has = false; };
  const pushCmd = () => { pushWord(); if (words.length) cmds.push(words); words = []; };
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === '\\' && quote === '"' && i + 1 < input.length) cur += input[++i];
      else cur += c;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; has = true; continue; }
    if (c === '\\' && i + 1 < input.length) { cur += input[++i]; has = true; continue; }
    if (c === '|' || c === '&' || c === ';' || c === '\n' || c === '(' || c === ')' || c === '`') { pushCmd(); continue; }
    if (c === ' ' || c === '\t') { pushWord(); continue; }
    cur += c; has = true;
  }
  pushCmd();
  return cmds;
}

const WRAPPERS = new Set(['sudo', 'command', 'env', 'nohup', 'time', 'builtin', 'exec', 'xargs', 'nice']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);

function base(w) { return w.split('/').pop(); }

function gitSub(words) {
  // 跳過 git 的全域選項，回傳 [子指令, 其後的字詞]
  let i = 1;
  while (i < words.length) {
    const w = words[i];
    if (w === '-C' || w === '-c' || w === '--git-dir' || w === '--work-tree') { i += 2; continue; }
    if (w.startsWith('-')) { i++; continue; }
    return [w, words.slice(i + 1)];
  }
  return [null, []];
}

// 回傳拒絕原因字串，或 null
export function checkWords(words, depth = 0) {
  let i = 0;
  while (i < words.length) {
    const w = words[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) { i++; continue; }
    if (WRAPPERS.has(base(w))) { i++; while (i < words.length && words[i].startsWith('-')) i++; continue; }
    break;
  }
  words = words.slice(i);
  if (!words.length) return null;
  const cmd = base(words[0]);
  const args = words.slice(1);

  if (cmd === 'rm') return '禁止 rm：直接刪除磁碟上的檔案。已 commit 的檔案請改用 git rm，其餘請先詢問使用者。';
  if (cmd === 'rmdir') return '禁止 rmdir：直接刪除資料夾。請先詢問使用者。';
  if (cmd === 'find' && args.some((a) => a === '-delete')) return '禁止 find -delete：批次刪除檔案。請先詢問使用者。';
  if (cmd === 'git') {
    const [sub, rest] = gitSub(words);
    if (sub === 'clean') return '禁止 git clean：永久刪除未追蹤檔案。請先詢問使用者。';
    if (sub === 'reset' && rest.includes('--hard')) return '禁止 git reset --hard：會丟掉未 commit 的修改。請先詢問使用者。';
    if (sub === 'push') {
      for (const a of rest) {
        if (a === '--force' || a === '--force-with-lease' || a.startsWith('--force-with-lease=') || a === '--delete' || a === '--mirror')
          return `禁止 git push ${a}：會覆蓋或刪除遠端內容。請先詢問使用者。`;
        if (/^-[a-zA-Z]*[fd][a-zA-Z]*$/.test(a)) return `禁止 git push ${a}：會覆蓋或刪除遠端內容。請先詢問使用者。`;
        if (/^:[^:]/.test(a) || /^\+/.test(a)) return `禁止 git push ${a}：冒號語法刪除遠端分支，加號語法強制覆蓋。請先詢問使用者。`;
      }
    }
    return null;
  }
  // bash -c "..." 內再檢查一層
  if (SHELLS.has(cmd) && depth < 3) {
    const k = args.indexOf('-c');
    if (k >= 0 && args[k + 1] !== undefined) return checkCommand(args[k + 1], depth + 1);
  }
  return null;
}

export function checkCommand(command, depth = 0) {
  if (typeof command !== 'string') return null;
  // $(...) 內的指令也要檢查
  const subs = [...command.matchAll(/\$\(([^()]*)\)/g)].map((m) => m[1]);
  for (const s of subs) { const r = checkCommand(s, depth + 1); if (r) return r; }
  for (const words of splitCommands(command)) {
    const r = checkWords(words, depth);
    if (r) return r;
  }
  return null;
}

export function decide(payload) {
  if (!payload || payload.tool_name !== 'Bash') return null;
  const reason = checkCommand(payload.tool_input && payload.tool_input.command);
  if (!reason) return null;
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } };
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  let payload;
  try { payload = JSON.parse(raw); } catch { process.exit(0); }
  const out = decide(payload);
  if (out) process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

import { fileURLToPath } from 'node:url';
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
