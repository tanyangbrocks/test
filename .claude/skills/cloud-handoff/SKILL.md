---
name: cloud-handoff
description: 電腦端主 session 把做到一半的任務交給雲端 session 的流程。使用者說「交給雲端」，或電腦端做到一半要改由雲端跑時使用。
---

# 交棒給雲端

## 何時用
任務耗時、使用者要離開電腦，或剩下的工作不需要本機環境時，把任務交給雲端 session。使用者在場，建立 session 的核准提示可以接受。需要本機環境才能做的工作不交棒。

## 交棒前，電腦端要做的事
1. 在 `team/tasks/<代號>.md` 寫清楚「已完成」與「下一步」，雲端只靠這份任務檔接續。
2. 雲端需要的檔案放進 repo 的 `team/inbox/resources/`。不放金鑰、密碼、token 等機密。
3. commit 並 push 到一個工作分支，不是預設分支。雲端只看得到已 push 的 repo，看不到電腦磁碟，所以沒 push 的內容雲端不會有。
4. 在任務檔的「分支」欄位寫下該分支名。

## 檢查並取得參數
執行 `node team/handoff.mjs <任務代號>`。它檢查任務檔通過驗證、狀態未完成、不在 main 或 master、`team/` 與 `docs/` 已 commit、HEAD 已 push、範本 `team/cloud-handoff-prompt.md` 存在，並輸出 JSON：`ok`、`problems`、`createSession`。`ok` 為 false 時先修正 `problems` 再重跑，不要硬派。

## 建立雲端 session
以 `createSession` 的內容呼叫 `create_session`：`title`、`source_url`、`source_revision`、`outcome_branch`、`prompt`。`source_url` 與 `source_revision` 讓新 session 在建立時就 clone 這個 repo 與分支，所以雲端會載入 repo 的 `CLAUDE.md` 與 skills，不用另外掛載。電腦端呼叫時沒有可繼承的雲端環境，先用 `list_environments` 選一個雲端環境，把它的 ID 當 `environment_id` 帶入。這一點只依工具說明推得，尚未從電腦端實測。提示詞由範本 `team/cloud-handoff-prompt.md` 填入 `{{TASK}}` 與 `{{BRANCH}}` 而來。呼叫時使用者會看到核准提示，待其核准。

## 交棒後
電腦端不等待。雲端不會傳訊回來，雙方都不用 `send_message`，進度與結果一律寫進 repo。

雲端 session 是 Auto 模式，部分動作可能被分類器擋下。雲端遇到需要使用者決定的事，寫進 `team/decisions.md`（狀態：待回覆），繼續做其他部分。容器閒置會被回收，所以雲端要定期 commit 並 push 到該分支，沒 push 的進度會遺失。

雲端做完時，更新任務檔、寫 `team/reports/<代號>.md`、執行 `node team/validate.mjs`，commit 並 push 到該分支，並可發一則推播給使用者。

## 得知結果
擇一：
- `node team/handoff.mjs --check <任務代號>`：fetch 分支後印出任務檔的狀態、已完成、下一步、卡住的事，以及報告與待回覆決策。
- `git fetch` 後直接讀分支上的任務檔與 `team/reports/<任務代號>.md`。
- `list_sessions` 與 `get_session` 查 `status_bucket`（working、blocked、review_ready、completed、failed）。

## 收尾
讀完報告與待回覆決策後向使用者彙整。合併進預設分支要使用者說了才做。
