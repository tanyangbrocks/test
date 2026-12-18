# 羊吃柳丁（測試雲端分工用）

## 規格
- 格狀場地（20x20），類似貪食蛇的玩法，但羊不會變長。
- 羊用方向鍵與 WASD 上下左右移動，按一次走一格（或持續朝同方向移動，由協調者決定並寫進 docs）。
- 場上隨機出現柳丁，羊吃到加分並重新生成柳丁。
- 狼會追著羊跑（尋路追逐，速度略慢於羊，隨分數提高變快；分數每增加一段可多一隻狼，上限 3 隻）。
- 羊被狼抓到即遊戲結束，顯示分數與「再玩一次」。
- 羊的圖用 `team/inbox/resources/orange-sheep.png`（500x500 去背 PNG，白色毛茸茸的羊臉）。狼與柳丁用 emoji 或自繪 canvas 圖形即可。
- 最終產出是單一檔案 `game/index.html`（圖片以 base64 內嵌），可離線開啟，也可直接當 Artifact 發佈。

## 分工（並行執行者，範圍互不重疊）
- 協調者（主 session）：確認介面合約、整合、驗收、組出單一 index.html。
- 執行者 A：`game/src/core.js`，格子、羊移動、柳丁生成、計分、遊戲狀態與結束判定。
- 執行者 B：`game/src/wolf.js`，狼的追逐（BFS 或貪婪追逐）、速度與數量曲線、不重疊柳丁與羊的出生點。
- 執行者 C：`game/src/render.js` 與 `game/src/style.css`，canvas 繪圖、羊圖載入、分數與結束畫面、手機觸控方向鍵。

## 介面合約（協調者先寫進 `game/CONTRACT.md` 再派工）
- 座標用 `{x, y}`，格子 0..N-1。
- `core.js` 匯出 `createGame(opts)`、`step(state, dir)`；`wolf.js` 匯出 `moveWolves(state)`；`render.js` 匯出 `draw(ctx, state, assets)`。
