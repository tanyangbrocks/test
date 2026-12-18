---
name: arch-agent-team
description: agent-team 架構（Claude Code 實驗功能）。在一個 session 內開數個隊員，共用任務清單並直接互相討論。研究、審查、競爭假設除錯且已經使用者核准時使用。
---

# agent-team

狀態：實驗功能，預設關閉，尚未在本專案的雲端環境驗證。任務檔的「核准」不是「是」時不可使用。

啟用：環境變數 `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`。只在互動 session 生效，`-p` 與 Agent SDK 不會生出隊員。雲端 session 算不算互動 session 尚未確認，第一次使用先做小試驗：要求生出兩個隊員各回報一句話，失敗就停止並回報主 session，改用 `arch-parallel-executors` 的唯讀審查或 `arch-subagents`。

適用：研究與審查，多人從不同角度同時調查再互相挑戰；競爭假設除錯；各自負責不同檔案的新模組。

不適用：循序任務、同檔案編輯、依賴很多的工作。官方文件自己說這些情況用單一 session 或子代理更有效。

額度成本：最高，每個隊員是獨立的 Claude 實例，隨隊員數線性增加。

做法：
1. 隊員 3 至 5 個，每人 5 至 6 個任務，每人負責不同的檔案或角度。
2. 生隊員時在提示詞寫足夠的背景，隊員不繼承 lead 的對話記錄。
3. 隊伍不能恢復、一個 session 只有一個隊伍、隊員不能再生隊員，所以任務必須在一個 session 內做完，且分段把結論寫進任務檔，不要只留在隊員的對話裡。
4. 隊員繼承 lead 的權限模式，不能個別設定。
5. 要把關時可用 `TaskCompleted` hook 呼叫 `node team/validate.mjs`，退出碼 2 擋下完成。
6. 完成後把結論、各隊員的發現與未解決的分歧寫進任務檔的「已完成」。
