(function (root) {
  const SG = root.SheepGame = root.SheepGame || {};

  const STEPS = [
    { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }
  ];

  function wrap(v, n) { return ((v % n) + n) % n; }

  // 環繞曼哈頓距離
  function dist(a, b, n) {
    const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
    return Math.min(dx, n - dx) + Math.min(dy, n - dy);
  }

  // 自帶 mulberry32，與 core.rand 同演算法；core 存在時優先用 core.rand
  function rand(state) {
    const core = SG.core;
    if (core && typeof core.rand === 'function') return core.rand(state);
    state.seed = (state.seed + 0x6D2B79F5) >>> 0;
    let t = state.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function wolfCount(score) { return Math.min(3, 1 + Math.floor(score / 5)); }
  function wolfSpeed(score) { return Math.min(0.95, 0.6 + 0.03 * score); }

  // 環繞 BFS：回傳 from 往 to 的下一格；blocked 為不可踏入的格子陣列（目標格不受限）
  function bfsNext(state, from, to, blocked) {
    const n = state.n;
    if (from.x === to.x && from.y === to.y) return { x: from.x, y: from.y };
    const block = new Uint8Array(n * n);
    (blocked || []).forEach(function (b) { block[b.y * n + b.x] = 1; });
    block[to.y * n + to.x] = 0;
    const first = new Int32Array(n * n).fill(-1); // 從起點出發的第一步（格索引）
    const seen = new Uint8Array(n * n);
    const start = from.y * n + from.x, goal = to.y * n + to.x;
    seen[start] = 1;
    const queue = [start];
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      const cx = cur % n, cy = (cur - cx) / n;
      for (let i = 0; i < 4; i++) {
        const nx = wrap(cx + STEPS[i].x, n), ny = wrap(cy + STEPS[i].y, n);
        const idx = ny * n + nx;
        if (seen[idx] || block[idx]) continue;
        seen[idx] = 1;
        first[idx] = cur === start ? idx : first[cur];
        if (idx === goal) {
          const f = first[idx];
          return { x: f % n, y: (f - (f % n)) / n };
        }
        queue.push(idx);
      }
    }
    return { x: from.x, y: from.y }; // 無路徑：原地
  }

  function ensureWolves(state) {
    const n = state.n;
    const need = wolfCount(state.score);
    while (state.wolves.length < need) {
      const taken = new Uint8Array(n * n);
      taken[state.sheep.y * n + state.sheep.x] = 1;
      taken[state.orange.y * n + state.orange.x] = 1;
      state.wolves.forEach(function (w) { taken[w.y * n + w.x] = 1; });
      const far = [];
      let best = [], bestD = -1;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          if (taken[y * n + x]) continue;
          const d = dist({ x: x, y: y }, state.sheep, n);
          if (d >= 8) far.push({ x: x, y: y });
          if (d > bestD) { bestD = d; best = [{ x: x, y: y }]; }
          else if (d === bestD) best.push({ x: x, y: y });
        }
      }
      const pool = far.length ? far : best;
      if (!pool.length) break;
      const c = pool[Math.floor(rand(state) * pool.length) % pool.length];
      state.wolves.push({ x: c.x, y: c.y });
    }
    return state;
  }

  function moveWolves(state) {
    ensureWolves(state);
    state.wolfAcc = (state.wolfAcc || 0) + wolfSpeed(state.score);
    if (state.wolfAcc >= 1 - 1e-9) {
      state.wolfAcc -= 1;
      for (let i = 0; i < state.wolves.length; i++) {
        const w = state.wolves[i];
        const others = state.wolves.filter(function (_, j) { return j !== i; });
        const nxt = bfsNext(state, w, state.sheep, others);
        w.x = nxt.x; w.y = nxt.y;
      }
    }
    return state;
  }

  SG.wolf = {
    wolfCount: wolfCount,
    wolfSpeed: wolfSpeed,
    ensureWolves: ensureWolves,
    moveWolves: moveWolves,
    bfsNext: bfsNext
  };
  if (typeof module !== 'undefined') module.exports = SG.wolf;
})(typeof window !== 'undefined' ? window : globalThis);
