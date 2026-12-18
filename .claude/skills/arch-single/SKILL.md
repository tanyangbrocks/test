---
name: arch-single
description: 單一代理架構。一個子代理（或主 session 自己）獨立完成一個任務，不再分工。任務小、循序、改同一批檔案或依賴很多時使用。
---

# 單一代理

適用：任務能由一個代理在一個階段內做完；步驟前後相依；會改同一批檔案。

不適用：能切成互不依賴的多塊、需要大量查證。

額度成本：最低。

做法：
1. 只改「範圍」內的檔案。
2. 每個步驟完成後執行 `node team/quota.mjs --check`，依 `team/executor-prompt.md` 處理 `soft` 與 `hard`。
3. 把進度寫進任務檔的「已完成」與「下一步」，中斷後可由別的子代理接手。

驗收：依任務檔「驗收條件」自我檢查，執行 `node team/validate.mjs`，再回報主 session。
