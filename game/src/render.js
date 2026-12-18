(function (root) {
  const SG = root.SheepGame = root.SheepGame || {};

  function loadAssets(sheepSrc) {
    return new Promise(function (resolve) {
      const img = new Image();
      img.onload = function () { resolve({ sheep: img }); };
      img.onerror = function () { resolve({ sheep: null }); };
      img.src = sheepSrc;
    });
  }

  function emoji(ctx, ch, cx, cy, size) {
    ctx.fillStyle = '#222';
    ctx.font = Math.floor(size) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, cx, cy + size * 0.06);
  }

  function draw(ctx, state, assets) {
    const W = ctx.canvas.width;
    const n = state.n;
    const c = W / n;

    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#bfe3a0' : '#cdeaae';
        ctx.fillRect(x * c, y * c, c, c);
      }
    }

    const o = state.orange;
    if (o) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.ellipse((o.x + 0.5) * c, (o.y + 0.82) * c, c * 0.3, c * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      emoji(ctx, '\uD83C\uDF4A', (o.x + 0.5) * c, (o.y + 0.5) * c, c * 0.78);
    }

    const wolves = state.wolves || [];
    for (let i = 0; i < wolves.length; i++) {
      emoji(ctx, '\uD83D\uDC3A', (wolves[i].x + 0.5) * c, (wolves[i].y + 0.5) * c, c * 0.85);
    }

    const s = state.sheep;
    if (s) {
      const cx = (s.x + 0.5) * c, cy = (s.y + 0.5) * c;
      const img = assets && assets.sheep;
      if (img && img.complete && img.naturalWidth) {
        const size = c * 1.05;
        ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
      } else {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#999';
        ctx.lineWidth = Math.max(1, c * 0.05);
        ctx.beginPath();
        ctx.arc(cx, cy, c * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    const sc = typeof document !== 'undefined' && document.getElementById('score');
    if (sc) sc.textContent = String(state.score);
  }

  function showGameOver(state, onRestart) {
    const ov = document.getElementById('overlay');
    const fs = document.getElementById('final-score');
    const btn = document.getElementById('restart');
    if (fs) fs.textContent = String(state.score);
    if (btn) {
      btn.onclick = function () { if (onRestart) onRestart(); };
    }
    if (ov) {
      ov.hidden = false;
      if (btn) btn.focus();
    }
  }

  function hideGameOver() {
    const ov = document.getElementById('overlay');
    if (ov) ov.hidden = true;
  }

  function bindTouch(rootEl, onDir) {
    if (!rootEl) return;
    const btns = rootEl.querySelectorAll('[data-dir]');
    Array.prototype.forEach.call(btns, function (b) {
      const dir = b.getAttribute('data-dir');
      let lastTouch = 0;
      b.addEventListener('touchstart', function (e) {
        e.preventDefault();
        lastTouch = Date.now();
        onDir(dir);
      }, { passive: false });
      b.addEventListener('click', function () {
        if (Date.now() - lastTouch < 500) return; // 避免觸控後重複觸發
        onDir(dir);
      });
    });
  }

  SG.render = { loadAssets: loadAssets, draw: draw, showGameOver: showGameOver, hideGameOver: hideGameOver, bindTouch: bindTouch };
  if (typeof module !== 'undefined') module.exports = SG.render;
})(typeof window !== 'undefined' ? window : globalThis);
