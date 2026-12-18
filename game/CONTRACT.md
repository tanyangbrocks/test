# 介面合約（T-1 羊吃柳丁）

所有模組是「經典 script」，不用 ES module（為了可內嵌成單一 index.html、可離線 file:// 開啟）。
每個檔案用 IIFE，把成員掛到 `window.SheepGame`（不存在就建立），同時在 Node 環境 `module.exports` 同一物件，方便單元測試：

```js
(function (root) {
  const SG = root.SheepGame = root.SheepGame || {};
  SG.core = { ... };            // wolf.js 掛 SG.wolf，render.js 掛 SG.render
  if (typeof module !== 'undefined') module.exports = SG.core;
})(typeof window !== 'undefined' ? window : globalThis);
```
Node 下 wolf.js 需要 core 時用 `require('./core.js')`；瀏覽器用 `SG.core`（載入順序 core → wolf → render）。

## 座標與方向
- 座標 `{x, y}`，0..N-1，x 向右、y 向下。N 預設 20。
- 方向字串：`'up' | 'down' | 'left' | 'right'`，或 `null`（維持現有方向）。

## 狀態 state（純資料，JSON 可序列化）
```
{
  n: 20,                       // 場地邊長（格）
  sheep: {x, y},
  dir: 'right' | ...,          // 羊目前方向
  orange: {x, y},              // 場上柳丁
  wolves: [{x, y}, ...],       // 0..3 隻
  score: 0,
  tick: 0,                     // 已執行的 step 次數
  over: false,                 // 是否被抓到
  wolfAcc: 0,                  // 狼移動累積量，只有 wolf.js 讀寫
  seed: <uint32>               // 隨機狀態，由 core.rand(state) 推進
}
```
遊戲時序：每個 tick（預設 140 ms）主程式依序做
1. `core.step(state, dir)`：羊移動、吃柳丁、tick+1、檢查抓到。
2. 若 `!state.over`：`wolf.moveWolves(state)`，然後 `core.checkCaught(state)`。

## core.js（執行者 A）→ `SG.core`
- `createGame(opts)`：opts `{n=20, seed}`；羊在中央、dir `'right'`、柳丁隨機在空格、wolves `[]`、score 0。回傳 state。
- `step(state, dir)`：dir 非 null 且不是現行方向的反方向才更新 `state.dir`；羊往 `state.dir` 走一格；撞牆則環繞到另一側（不死）；羊踩到柳丁 → `score += 1`、`respawnOrange`；`tick += 1`；呼叫 `checkCaught`。`state.over` 時不動作。回傳 state（原地修改）。
- `checkCaught(state)`：任一狼與羊同格 → `state.over = true`；回傳 boolean。
- `respawnOrange(state)`：柳丁放到不與羊、狼重疊的隨機空格。
- `freeCells(state)`：回傳未被羊、狼、柳丁佔用的格子陣列。
- `rand(state)`：回傳 [0,1) 的偽隨機數並推進 `state.seed`（mulberry32），結果可重現。
- `wrap(v, n)`、`DIRS = {up:{x:0,y:-1}, ...}`、`OPPOSITE`。

## wolf.js（執行者 B）→ `SG.wolf`
- `wolfCount(score)`：`min(3, 1 + floor(score / 5))`。
- `wolfSpeed(score)`：每 tick 的移動量，`min(0.95, 0.6 + 0.03 * score)`（略慢於羊的 1.0）。
- `ensureWolves(state)`：狼數不足 `wolfCount(score)` 時補生，出生點為離羊曼哈頓（環繞）距離至少 8 的空格（不夠遠就取最遠），不與柳丁、羊、其他狼重疊。
- `moveWolves(state)`：先 `ensureWolves`；`state.wolfAcc += wolfSpeed(score)`；累積 ≥ 1 時 `wolfAcc -= 1`，每隻狼用 BFS（場地環繞，與羊一致）朝羊走一格最短路徑的下一步；狼之間盡量不疊在同格（被占時嘗試次佳步，否則原地）；狼可以踩柳丁。不修改 `over`（由 core.checkCaught 判定）。
- `bfsNext(state, from, to, blocked)`：回傳 from 往 to 的下一格 `{x,y}`（環繞 BFS），可獨立測試。

## render.js（執行者 C）→ `SG.render`
- `loadAssets(sheepSrc)`：回傳 Promise<{sheep: HTMLImageElement}>。
- `draw(ctx, state, assets)`：依 `ctx.canvas.width / state.n` 算格寬；畫背景棋盤、柳丁（🍊 emoji 或圓形）、狼（🐺 emoji 或自繪）、羊（assets.sheep 圖，載入失敗時畫白圓代替）。不改 state。同時更新 `#score` 的文字（存在時）。
- `showGameOver(state, onRestart)`：顯示 `#overlay`，`#final-score` 填入分數，`#restart` 按下呼叫 onRestart；`hideGameOver()` 隱藏。
- `bindTouch(rootEl, onDir)`：`rootEl` 內有 `data-dir="up|down|left|right"` 的按鈕，點擊/touchstart 時呼叫 `onDir(dir)`。

## 頁面骨架（協調者負責，C 的 CSS 要對應這些 id/class）
```html
<div id="app">
  <header><span>🍊 分數：<b id="score">0</b></span></header>
  <div id="board"><canvas id="game" width="600" height="600"></canvas>
    <div id="overlay" hidden><h2>被狼抓到了！</h2><p>分數：<b id="final-score">0</b></p><button id="restart">再玩一次</button></div>
  </div>
  <div id="touch"><button data-dir="up">▲</button><button data-dir="left">◀</button><button data-dir="down">▼</button><button data-dir="right">▶</button></div>
</div>
```
`#touch` 預設只在觸控裝置（`@media (pointer: coarse)`）顯示。

## 輸入（協調者的 main 腳本）
方向鍵與 WASD 設定「待處理方向」，下個 tick 傳入 `step`；`R` 或 Enter 在結束畫面可重玩。
