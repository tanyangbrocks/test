(function (root) {
  const SG = root.SheepGame = root.SheepGame || {};

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function wrap(v, n) {
    return ((v % n) + n) % n;
  }

  // mulberry32：回傳 [0,1)，推進 state.seed
  function rand(state) {
    state.seed = (state.seed + 0x6D2B79F5) >>> 0;
    let t = state.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function freeCells(state) {
    const n = state.n;
    const used = new Set();
    const key = (c) => c.y * n + c.x;
    if (state.sheep) used.add(key(state.sheep));
    if (state.orange) used.add(key(state.orange));
    (state.wolves || []).forEach((w) => used.add(key(w)));
    const out = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!used.has(y * n + x)) out.push({ x, y });
      }
    }
    return out;
  }

  function respawnOrange(state) {
    // 柳丁自身所在格也要視為可用，所以先暫時移除
    const old = state.orange;
    state.orange = null;
    const cells = freeCells(state);
    if (cells.length === 0) {
      state.orange = old;
      return state.orange;
    }
    const c = cells[Math.floor(rand(state) * cells.length)];
    state.orange = { x: c.x, y: c.y };
    return state.orange;
  }

  function checkCaught(state) {
    const caught = (state.wolves || []).some(
      (w) => w.x === state.sheep.x && w.y === state.sheep.y
    );
    if (caught) state.over = true;
    return caught;
  }

  function createGame(opts) {
    opts = opts || {};
    const n = opts.n || 20;
    let seed = opts.seed;
    if (seed === undefined || seed === null) {
      seed = (Math.floor(Math.random() * 4294967296)) >>> 0;
    }
    const state = {
      n,
      sheep: { x: Math.floor(n / 2), y: Math.floor(n / 2) },
      dir: 'right',
      orange: null,
      wolves: [],
      score: 0,
      tick: 0,
      over: false,
      wolfAcc: 0,
      seed: seed >>> 0
    };
    respawnOrange(state);
    return state;
  }

  function step(state, dir) {
    if (state.over) return state;
    if (dir && DIRS[dir] && dir !== OPPOSITE[state.dir]) state.dir = dir;
    const d = DIRS[state.dir];
    state.sheep.x = wrap(state.sheep.x + d.x, state.n);
    state.sheep.y = wrap(state.sheep.y + d.y, state.n);
    if (state.orange &&
        state.sheep.x === state.orange.x && state.sheep.y === state.orange.y) {
      state.score += 1;
      respawnOrange(state);
    }
    state.tick += 1;
    checkCaught(state);
    return state;
  }

  SG.core = {
    DIRS, OPPOSITE, wrap, rand, freeCells, respawnOrange,
    createGame, step, checkCaught
  };
  if (typeof module !== 'undefined') module.exports = SG.core;
})(typeof window !== 'undefined' ? window : globalThis);
