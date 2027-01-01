/* Makes levels with portals after tools/portal_plan.js:  node tools/portal_levels.js 126 [seconds]
   A board is only taken when it has exactly one solution; when that solution goes through every portal; when it has no solution without any one
   of them (so nobody can get round a portal); when no linked pair is decoration; and when no clue stands at a gate, which would give it away. */
const E = require('../js/engine.js'), PLAN = require('./portal_plan.js'), hard = require('./effort.js');
const rng = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const D = E.DIRS, WIDE = 4.5, ROWS = 5, MAX = 1100000;
const XY = ([q, r]) => [q + r / 2, r * 0.866], mid = (cells, [c, d]) => { const a = XY(cells[c]), b = XY(D[d]); return [a[0] + b[0] / 2, a[1] + b[1] / 2]; };

/* islands: compact groups of tiles with a gap of at least one tile between them */
function land(sizes, R) {
  const cells = [], home = new Map(), fits = p => { const all = [...cells, p], X = all.map(c => c[0] + c[1] / 2), Y = all.map(c => c[1]); return Math.max(...X) - Math.min(...X) <= WIDE + (sizes.length > 1 ? 0.5 : 0) && Math.max(...Y) - Math.min(...Y) <= ROWS + (sizes.length > 1); };
  for (let s = 0; s < sizes.length; s++) {
    const mine = []; let guard = 0;
    while (mine.length < sizes[s]) {
      if (++guard > 1500) return null; let p;
      if (!mine.length) p = s ? [Math.floor(R() * 13) - 6, Math.floor(R() * 11) - 5] : [0, 0]; else { const c = mine[Math.floor(R() * mine.length)], d = D[Math.floor(R() * 6)]; p = [c[0] + d[0], c[1] + d[1]]; }
      if (home.has(p.join())) continue; const near = D.map(d => home.get([p[0] + d[0], p[1] + d[1]].join())).filter(x => x !== undefined);
      if (near.some(x => x !== s) || (mine.length > 2 && near.length < 2) || !fits(p)) continue; mine.push(p); cells.push(p); home.set(p.join(), s);
    }
  }
  return { cells, isle: cells.map(c => home.get(c.join())) };
}
/* which islands the portals join: a chain, and then back to the start */
const routes = (isles, k) => [...Array(k)].map((_, i) => isles === 1 ? [0, 0] : isles === 2 ? [0, 1] : [i % isles, (i + 1) % isles]);
function gates({ cells, isle }, isles, k, closed, R) {
  const at = new Map(cells.map((c, i) => [c.join(), i])), touch = E.neighbours(cells), ends = [], out = [], over = ([c, d]) => at.get([cells[c][0] + D[d][0], cells[c][1] + D[d][1]].join());
  const kinds = shuffle([...Array(2 * k)].map((_, i) => i < closed), R); let n = 0;
  for (const [x, y] of routes(isles, k)) {
    const pair = []; for (const w of [x, y]) {
      const want = kinds[n++], all = []; cells.forEach((_, c) => { if (isle[c] === w) for (let d = 0; d < 6; d++) { const o = over([c, d]); if ((o !== undefined) === want) all.push([c, d]); } });
      const e = shuffle(all, R).find(e => { const m = mid(cells, e); return !ends.some(f => { const g = mid(cells, f); return Math.hypot(m[0] - g[0], m[1] - g[1]) < 0.62 || f[0] === e[0]; }); }); if (!e) return null; pair.push(e); ends.push(e);
    }
    const [[a], [b]] = pair; if (touch[a].includes(b)) return null;
    if (isle[a] === isle[b] && Math.hypot(...mid(cells, pair[0]).map((v, i) => v - mid(cells, pair[1])[i])) < 1.9) return null; out.push(pair);
  }
  return out;
}
/* a path over every tile that goes through every portal */
function walk(way, portals, R) {
  const n = way.length;
  for (let k = 0; k < 60; k++) {
    const v = new Set(), path = []; let c = Math.floor(R() * n);
    while (c !== undefined) { v.add(c); path.push(c); const to = way[c].filter(d => !v.has(d)).map(d => [way[d].filter(x => !v.has(x)).length * 3 + R() * 7, d]).sort((x, y) => x[0] - y[0]); c = to.length ? to[0][1] : undefined; }
    if (path.length === n && portals.every(([[a], [b]]) => Math.abs(path.indexOf(a) - path.indexOf(b)) === 1)) return path;
  }
  return null;
}
function dress(level, l, R, tries) {
  const P = PLAN[l], { cells, solution, portals } = level, { way, touch } = E.maps(level), n = cells.length, count = E.linkCount(l), good = [], gate = new Set(portals.flat().map(e => solution.indexOf(e[0]))); let best = null;
  for (let a = 0; a < n; a++) for (let b = a + 3; b < n && b - a <= 20; b++) if (touch[solution[a]].includes(solution[b])) good.push([a, b]);
  const search = (pos, links, m = maps, max = MAX) => { const s = { nodes: 0, max }, r = E.solve(m.way, pos, 2, links, s, m.touch); return s.nodes > max ? { n: 9, nodes: s.nodes } : { n: r.length, nodes: s.nodes }; }, maps = { way, touch };
  for (let t = 0; t < tries; t++) {
    const links = []; for (const p of shuffle(good.slice(), R)) if (links.length < count && !links.some(q => p.some(f => q.some(g => Math.abs(f - g) < 2)))) links.push(p);
    if (links.length < count) return best; links.sort((x, y) => x[0] - y[0]);
    const tied = links.flat(), pos = solution.slice(); pos.forEach((_, f) => { if (tied.includes(f) || gate.has(f)) pos[f] = -1; });
    let now = search(pos, links); if (now.n !== 1) continue;
    for (const f of shuffle([...pos.keys()].filter(f => pos[f] >= 0), R)) { const was = pos[f]; if (pos.filter(c => c >= 0).length <= P.clues[0]) break; pos[f] = -1; const k = search(pos, links); if (k.n === 1) now = k; else pos[f] = was; }
    const fixed = [...pos.keys()].filter(f => pos[f] >= 0); if (fixed.length > P.clues[1]) continue;
    if (links.some((_, i) => { const k = search(pos, links.filter((_, j) => j !== i), maps, MAX * 3); return k.n === 1 || k.n === 0; })) continue;      // a pair that changes nothing
    if (portals.some((_, i) => { const m = E.maps({ cells, portals }), [[a], [b]] = portals[i]; m.way[a] = m.way[a].filter(c => c !== b); m.way[b] = m.way[b].filter(c => c !== a); return search(pos, links, m, MAX * 3).n !== 0; })) continue;      // a portal that can be avoided
    const h = hard({ ...level, fixed, links }, links, P.effort * 4); if (h.found !== 1) continue;      // a second, separate search agrees
    const off = Math.abs(Math.log(h.effort / P.effort)); if (!best || off < best.off) best = { ...level, fixed, links, nodes: now.nodes, effort: h.effort, off };
  }
  return best;
}
function make(l, seconds = 60, seed = l * 6151 + 17) {
  const P = PLAN[l], R = rng(seed), until = Date.now() + seconds * 1000; let best = null;
  while (Date.now() < until && !(best && best.off < 0.05)) {
    const b = land(P.tiles, R); if (!b) continue;
    for (let g = 0; g < 6; g++) { const portals = gates(b, P.tiles.length, E.portalCount(l), P.closed, R); if (!portals) continue;
      const way = E.maps({ cells: b.cells, portals }).way; if (way.some(a => a.length < 1)) continue; const solution = walk(way, portals, R); if (!solution) continue;
      const d = dress({ cells: b.cells, solution, portals }, l, R, 3); if (d && (!best || d.off < best.off)) best = d; if (Date.now() > until) break; }
  }
  if (!best) throw new Error('no board found for level ' + l); return best;
}
module.exports = { make };
if (require.main === module) { const l = +process.argv[2], b = make(l, +process.argv[3] || 60, process.argv[4] ? +process.argv[4] : undefined); if (!b.links.length) delete b.links; const { cells, solution, fixed, links, portals } = b; console.error(l, 'effort', b.effort, 'nodes', b.nodes, 'off', b.off.toFixed(2), 'clues', fixed.length); console.log(JSON.stringify({ cells, solution, fixed, ...(links ? { links } : {}), portals })); }
