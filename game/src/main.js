(function () {
  const SG = window.SheepGame, core = SG.core, wolf = SG.wolf, render = SG.render;
  const TICK_MS = 140;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let state, assets = {}, pending = null, timer = null;

  function start() {
    state = core.createGame({ n: 20, seed: (Math.random() * 4294967296) >>> 0 });
    wolf.ensureWolves(state);
    pending = null;
    render.hideGameOver();
    render.draw(ctx, state, assets);
    clearInterval(timer);
    timer = setInterval(tick, TICK_MS);
  }
  function tick() {
    core.step(state, pending);
    pending = null;
    if (!state.over) { wolf.moveWolves(state); core.checkCaught(state); }
    render.draw(ctx, state, assets);
    if (state.over) {
      clearInterval(timer);
      render.showGameOver(state, start);
    }
  }
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  window.addEventListener('keydown', function (e) {
    if (state && state.over) {
      if (e.key === 'Enter' || e.key === 'r' || e.key === 'R') start();
      return;
    }
    const d = KEYS[e.key];
    if (d) { pending = d; e.preventDefault(); }
  });
  render.bindTouch(document.getElementById('touch'), function (d) { pending = d; });
  window.__game = { get state() { return state; }, start: start };
  render.loadAssets(window.SHEEP_IMG_SRC).then(function (a) { assets = a; start(); }, function () { start(); });
})();
