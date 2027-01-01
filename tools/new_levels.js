/* Makes new levels, with Linked Fruits, and prints them as lines for js/levels.js:
     node tools/new_levels.js 101 125      (levels with portals come from tools/portal_levels.js)
   Every level gets Engine.linkCount(level) pairs. No pair is decoration: without any one of them the board would have more than one
   solution, and with all of them it has exactly one. tools/check_levels.js (run by tools/stamp.py) checks the result before publishing. */
const E = require('../js/engine.js'), N = 26;
const rng = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* how far apart in the alphabet partners may be, and how much searching the board should take: both grow with the level */
const stretch = l => l <= 103 ? [3, 6] : l <= 110 ? [4, 9] : l <= 120 ? [6, 14] : l <= 130 ? [5, 16] : [4, 22];
const effort = l => Math.min(900000, 60000 * Math.pow(1.055, Math.max(0, l - 104)));
const MAX = 1200000;                                                        // more would make a phone wait when the level opens

/* Chooses pairs and clues for a board. Returns { links, fixed, nodes } or null. */
function dress(cells, solution, l, seed, tries = 60) {
  const R = rng(seed * 7919 + l * 104729 + 1), adj = E.neighbours(cells), n = cells.length, count = E.linkCount(l), [lo, hi] = stretch(l), aim = effort(l), good = []; let best = null;
  for (let a = 0; a < n; a++) for (let b = a + lo; b < n && b - a <= hi; b++) if (adj[solution[a]].includes(solution[b])) good.push([a, b]);
  const unique = (pos, links, max = MAX) => { const s = { nodes: 0, max }, r = E.solve(adj, pos, 2, links, s); return s.nodes <= max && r.length === 1 ? s.nodes : 0; };
  for (let t = 0; t < tries; t++) {
    const links = []; for (const p of shuffle(good.slice(), R)) if (links.length < count && !links.some(q => p.some(f => q.some(g => Math.abs(f - g) < 2)) || Math.abs(p[0] - q[0]) < 3)) links.push(p);
    if (links.length < count) continue; links.sort((x, y) => x[0] - y[0]);
    const pos = solution.slice(), tied = links.flat(); let nodes = 0, bad = false; tied.forEach(f => { pos[f] = -1; });
    if (!unique(pos, links)) continue;
    for (const f of shuffle([...pos.keys()].filter(f => !tied.includes(f)), R)) { pos[f] = -1; const k = unique(pos, links); if (k) nodes = k; else pos[f] = solution[f]; }
    const fixed = [...pos.keys()].filter(f => pos[f] >= 0); if (fixed.length < 2 || fixed.length > 4) continue;
    for (let i = 0; i < links.length && !bad; i++) if (unique(pos, links.filter((_, j) => j !== i), MAX * 3)) bad = true;     // a pair that changes nothing
    if (bad) continue;
    const off = Math.abs(Math.log(nodes / aim)) + (fixed.length === 2 && l < 131 ? 1.5 : 0) + (fixed.length === 4 ? 0.4 : 0); if (!best || off < best.off) best = { links, fixed, nodes, off };
  }
  return best;
}

/* A random compact board of 26 tiles, at most 6 rows, with a path through all of them. */
function board(R) {
  const D = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  for (;;) {
    const cells = [[0, 0]], has = new Set(['0,0']), touch = (q, r) => D.filter(([a, b]) => has.has(`${q + a},${r + b}`)).length;
    for (let k = 0; k < 4000 && cells.length < N; k++) {
      const [q0, r0] = cells[Math.floor(R() * cells.length)], [a, b] = D[Math.floor(R() * 6)], q = q0 + a, r = r0 + b; if (has.has(`${q},${r}`) || (cells.length > 4 && touch(q, r) < 2)) continue;
      const X = [...cells, [q, r]].map(c => c[0] + c[1] / 2), Y = [...cells, [q, r]].map(c => c[1]); if (Math.max(...X) - Math.min(...X) > 4.5 || Math.max(...Y) - Math.min(...Y) > 5) continue; cells.push([q, r]); has.add(`${q},${r}`);
    }
    if (cells.length < N) continue; const adj = E.neighbours(cells); if (adj.some(a => a.length < 2)) continue;
    for (let k = 0; k < 40; k++) {
      const v = new Set(), path = []; let c = Math.floor(R() * N);
      while (c !== undefined) { v.add(c); path.push(c); const to = adj[c].filter(d => !v.has(d)).map(d => [adj[d].filter(x => !v.has(x)).length * 3 + R() * 7, d]).sort((x, y) => x[0] - y[0]); c = to.length ? to[0][1] : undefined; }
      if (path.length === N) return { cells, solution: path };
    }
  }
}
function level(l) {
  const R = rng(l * 6151 + 17); let best = null;
  for (let k = 0; k < 400 && !(best && best.off < 0.5); k++) { const b = board(R), d = dress(b.cells, b.solution, l, k + 1, 12); if (d && (!best || d.off < best.off)) best = { ...b, ...d }; }
  if (!best) throw new Error('no board found for level ' + l); return { cells: best.cells, solution: best.solution, fixed: best.fixed, links: best.links };
}
module.exports = { dress, level, effort };
if (require.main === module) { const [a, b = a] = process.argv.slice(2).map(Number); if (!(a >= E.LINKS_FROM)) throw new Error('give the first and last level, from ' + E.LINKS_FROM); for (let l = a; l <= b; l++) if (E.portalCount(l)) throw new Error(`level ${l} has portals: use tools/portal_levels.js`);
  for (let l = a; l <= b; l++) console.log('  ' + JSON.stringify(level(l)) + ','); }
