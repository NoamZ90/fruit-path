/* Particle layer: juice drops, sparkles and confetti on one canvas that only runs while something is moving. */
const FX = (() => {
  const cv = document.getElementById('fx'), g = cv.getContext('2d');
  let w = 0, h = 0, parts = [], running = false, last = 0;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function size() { const d = Math.min(1.5, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); }
  addEventListener('resize', size); size();
  const rnd = (a, b) => a + Math.random() * (b - a);
  function add(p) { if (calm) return; parts.push(p); if (parts.length > 260) parts.splice(0, parts.length - 260); if (!running) { running = true; cv.style.visibility = ''; last = performance.now(); requestAnimationFrame(frame); } }
  function star(x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now; g.clearRect(0, 0, w, h);
    parts = parts.filter(p => (p.t += dt) < p.life);
    for (const p of parts) {
      if (p.t < 0) continue;
      p.vy += p.grav * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt * 0.6; p.x += p.vx * dt; p.y += p.vy * dt;
      const k = p.t / p.life; g.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3; g.fillStyle = p.color;
      if (p.kind === 'drop') {
        const r = p.r * (1 - k * 0.5), a = Math.atan2(p.vy, p.vx), s = Math.min(1.7, 1 + Math.hypot(p.vx, p.vy) / 420);
        g.save(); g.translate(p.x, p.y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, r * s, r / Math.sqrt(s), 0, 0, 7); g.fill();
        g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(-r * 0.2, -r * 0.3, r * 0.28, 0, 7); g.fill(); g.restore();
      } else if (p.kind === 'spark') star(p.x, p.y, p.r * Math.sin(Math.PI * k));
      else { g.save(); g.translate(p.x, p.y); g.rotate(p.spin * p.t); g.scale(1, Math.cos(p.t * p.flip)); g.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); g.restore(); }
    }
    g.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(frame); else { running = false; cv.style.visibility = 'hidden'; }
  }
  return {
    juice(x, y, color, n = 12) {
      for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(90, 260); add({ kind: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, r: rnd(3, 6.5), color, grav: 620, drag: 1.6, t: 0, life: rnd(0.4, 0.7) }); }
      for (let i = 0; i < 6; i++) { const a = rnd(0, 6.3), v = rnd(60, 130); add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(7, 12), color: '#fff', grav: 0, drag: 2.5, t: -rnd(0, 0.1), life: rnd(0.35, 0.6) }); }
    },
    sparkle(x, y, n = 10, color = '#fff6a0', spread = 60) {
      for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(0.5, 2) * spread; add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(6, 14), color, grav: 30, drag: 2, t: -rnd(0, 0.15), life: rnd(0.5, 1) }); }
    },
    confetti(n = 90) {
      const C = ['#ff4f93', '#ffd21f', '#5bd13a', '#35b7ff', '#a45cf0', '#ff8a2b'];
      for (let i = 0; i < n; i++) add({ kind: 'paper', x: rnd(0, w), y: rnd(-h * 0.35, -10), vx: rnd(-40, 40), vy: rnd(60, 200), r: rnd(4, 7), color: C[i % 6], grav: 120, drag: 0.7, spin: rnd(-4, 4), flip: rnd(4, 9), t: 0, life: rnd(2.2, 3.6) });
    },
  };
})();
