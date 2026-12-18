// 組出單一檔案 game/index.html：node game/build.mjs
import fs from 'fs';
const r = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const img = fs.readFileSync(new URL('../team/inbox/resources/orange-sheep.png', import.meta.url)).toString('base64');
const js = ['core', 'wolf', 'render', 'main'].map(n => r(`./src/${n}.js`)).join('\n');
const html = `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>羊吃柳丁</title>
<meta name="claude:search" content="A small grid-based browser game like Snake. You steer a fluffy white sheep with arrow keys or WASD to eat oranges for points while wolves chase you and get faster as your score rises. Bright green checkerboard look. Also known as sheep and oranges, Snake-style arcade game.">
<style>
${r('./src/style.css')}
</style></head><body>
<div id="app">
  <header><span>🍊 分數：<b id="score">0</b></span></header>
  <div id="board"><canvas id="game" width="600" height="600"></canvas>
    <div id="overlay" hidden><h2>被狼抓到了！</h2><p>分數：<b id="final-score">0</b></p><button id="restart">再玩一次</button></div>
  </div>
  <div id="touch"><button data-dir="up">▲</button><button data-dir="left">◀</button><button data-dir="down">▼</button><button data-dir="right">▶</button></div>
</div>
<script>window.SHEEP_IMG_SRC="data:image/png;base64,${img}";</script>
<script>
${js}
</script></body></html>`;
fs.writeFileSync(new URL('./index.html', import.meta.url), html);
console.log('built', html.length);
