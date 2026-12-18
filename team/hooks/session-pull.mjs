// SessionStart hook：session 啟動時在本 repo 執行 `git pull --ff-only`，讓規範與 skills 保持最新。
// 失敗（有未 commit 的修改、分支分歧、沒網路、不在 git repo、沒有上游）一律忽略，結束碼固定為 0，不擋住 session 啟動。
// 不輸出任何文字，避免內容被當成 session 的上下文。逾時 20 秒。
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
spawnSync('git', ['pull', '--ff-only'], { cwd: repo, stdio: 'ignore', timeout: 20000 });
process.exit(0);
