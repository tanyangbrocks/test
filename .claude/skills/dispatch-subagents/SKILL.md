---
name: dispatch-subagents
description: 主 session 把工作派給子代理並驗收的流程。使用者交辦耗時或可並行的工作、收到子代理完成通知、session 重啟要接續，或要更新辦公室頁面時使用。
---

# 子代理派工

主 session 負責派工與驗收，實作交給子代理，自己只收路徑與摘要。小工作（單一代理程度）直接做，不走這個流程。

## 建任務與選架構
1. 依 `team/tasks/_template.md` 建任務檔，填好範圍、依賴、交付物格式、驗收條件。
2. 用 `arch-select` 選架構，寫入任務檔的「架構」與「架構理由」。
3. 範圍重疊的任務不同時派出。

## 派出
1. 先執行 `node team/quota.mjs --check`。結果為 `hard` 就不派，為 `soft` 不派新任務，只處理已在跑的。
2. 執行 `node team/next.mjs`，取得可以派出的任務。
3. 依 `team/executor-prompt.md` 把 `{{TASK}}` 換成任務代號，用 Agent 工具派出子代理。互不依賴、範圍不重疊的任務在同一個回合並行派出。
4. 告訴使用者派了什麼、預期產出。不用 `send_message` 做自動流程。

## 收到完成通知
1. 執行 `node team/validate.mjs team/tasks/<代號>.md`，有錯誤就退回修正。
2. 檢查產出是否符合任務檔的驗收條件，且改動沒有超出範圍。
3. 通過後 commit 並 push，再向使用者回報。

## 接續
session 重啟後讀 `team/tasks/` 的任務檔，以「已完成」「下一步」為準。狀態為進行中但沒有對應子代理的任務，依 `team/executor-prompt.md` 重新派出。狀態為「暫停（額度）」的任務等額度恢復後再派。

## 決策彙整
子代理與主 session 遇到需要使用者決定的事，一律在 `team/decisions.md` 新增狀態為「待回覆」的條目，然後繼續做不依賴它的部分，不停下來問。所有能做的都做完後，用一則訊息把全部待回覆決策與遇到的問題彙整給使用者。每項包含問題、選項、建議、被卡住的工作。

## 辦公室更新
派出與收到結果後依序進行：
1. `node team/quota.mjs --check`。
2. `node team/office/update.mjs --main-task "<一句話>"`，說明主 session 現在在做什麼。
3. 用 Artifact 工具重新發布 `team/office/index.html`，附 `files` 把 `status.json` 對應到 `team/office/status.json`，網址為 https://claude.ai/artifact/32xrs8scSvG6zSx3b98Y1m。發布會跳出使用者的核准提示。

## 不做
- 替使用者決定。
- 刪除檔案，依 `CLAUDE.md` 第一節。
- 在子代理之間轉達訊息，它們不通訊，需要的資訊寫進任務檔。
