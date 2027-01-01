/* FRUIT PATH – puzzle engine. Pure logic, no DOM. Used by the game, the level generator and the tests.
   A level: { cells:[[q,r],...] axial hex coordinates, solution:[cell index of fruit 0,1,2...], fixed:[fruit indexes given as clues],
     links:[[a,b],...] pairs of linked fruits, which must stand on tiles that share an edge (level 101 and up),
     portals:[[[cell,dir],[cell,dir]],...] pairs of portal ends (level 126 and up). An end sits on one edge of a tile, the edge towards DIRS[dir], and
     opens into that tile: whoever goes out over the edge comes in over the edge of the other end, heading the opposite way of its dir. } */
(function (root) {
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  function neighbours(cells) {
    const at = new Map(cells.map((c, i) => [c.join(), i]));
    return cells.map(([q, r]) => DIRS.map(([a, b]) => at.get([q + a, r + b].join())).filter(i => i !== undefined));
  }

  /* Two maps of a board. `touch`: the tiles that share an open edge. `way`: where the path may go on, which is `touch` plus the portals.
     A portal takes its edge: when it stands between two tiles, they no longer touch there. Without portals both maps are simply the neighbours. */
  const opposite = d => (d + 3) % 6;
  function maps({ cells, portals = [] }) {
    const all = neighbours(cells); if (!portals.length) return { touch: all, way: all };
    const at = new Map(cells.map((c, i) => [c.join(), i])), shut = new Set();
    portals.flat().forEach(([c, d]) => { const o = at.get([cells[c][0] + DIRS[d][0], cells[c][1] + DIRS[d][1]].join()); if (o !== undefined) shut.add(c + '-' + o).add(o + '-' + c); });
    const touch = all.map((to, c) => to.filter(o => !shut.has(c + '-' + o))), way = touch.map(t => t.slice());
    portals.forEach(([[a], [b]]) => { way[a].push(b); way[b].push(a); });
    return { touch, way };
  }
  /* the portal that joins two tiles, or -1 */
  const portalOf = (portals = [], a, b) => portals.findIndex(([[x], [y]]) => (x === a && y === b) || (x === b && y === a));

  /* Linked Fruits: how many pairs a level has. Every level from 101 on has at least one, except 126 and 127, where only the portals are new.
     Levels 126-175 follow a plan of their own: [linked pairs, portals]. */
  const LINKS_FROM = 101;
  const PORTALS_FROM = 126, PLAN = { 126: [0, 1], 127: [0, 1], 128: [1, 1], 129: [1, 1], 130: [1, 1], 131: [1, 1], 132: [1, 1], 133: [1, 1], 134: [1, 1], 135: [1, 1], 136: [1, 1], 137: [2, 1], 138: [2, 1],
    139: [1, 2], 140: [1, 2], 141: [2, 1], 142: [1, 2], 143: [2, 2], 144: [2, 2], 145: [1, 2], 146: [2, 2], 147: [2, 2], 148: [2, 2], 149: [2, 2], 150: [2, 3],
    151: [3, 2], 152: [2, 3], 153: [2, 2], 154: [3, 3], 155: [3, 3], 156: [2, 3], 157: [3, 1], 158: [2, 3], 159: [3, 2], 160: [2, 2], 161: [3, 1], 162: [2, 2], 163: [2, 2], 164: [3, 2], 165: [3, 2], 166: [3, 3], 167: [2, 3], 168: [3, 3], 169: [3, 1], 170: [3, 3], 171: [2, 3], 172: [2, 3], 173: [3, 2], 174: [2, 2], 175: [2, 3] };
  const portalCount = l => PLAN[l] ? PLAN[l][1] : 0;
  const linkCount = l => PLAN[l] ? PLAN[l][0] : l < LINKS_FROM ? 0 : l <= 120 ? 1 : l < PORTALS_FROM ? 1 + (l % 2 === 0) : Math.min(6, 3 + Math.floor((l - 151) / 25));
  /* fruit -> its partner, or -1 */
  const partners = (n, links = []) => { const w = new Array(n).fill(-1); links.forEach(([a, b]) => { w[a] = b; w[b] = a; }); return w; };
  /* A new level that comes without pairs still gets them: spread along the path, taken from its own solution, so it stays solvable. */
  function autoLinks(level, count) {
    const { cells, solution, fixed } = level, adj = maps(level).touch, n = cells.length, out = [], all = [];
    for (let a = 0; a < n; a++) for (let b = a + 3; b < n; b++) if (adj[solution[a]].includes(solution[b])) all.push([a, b]);
    const clue = f => fixed.includes(f), worth = ([a, b]) => { const near = Math.min(9, ...out.flat().flatMap(f => [Math.abs(f - a), Math.abs(f - b)])); return near * 3 + Math.min(b - a, 12) - 20 * (clue(a) + clue(b)); };
    while (out.length < count) { const free = all.filter(p => !out.flat().some(f => p.includes(f))); if (!free.length) break; out.push(free.reduce((x, y) => worth(y) > worth(x) ? y : x)); }
    return out.sort((x, y) => x[0] - y[0]);
  }

  /* the pairs of level number l, whether they were chosen by the generator or not */
  const linksOf = (level, l) => l < LINKS_FROM ? [] : level.links && level.links.length ? level.links : autoLinks(level, linkCount(l));

  /* Every complete filling that agrees with `pos` (fruit -> cell, or -1) and keeps all linked fruits together. Stops after `limit`.
     `adj` says where the path may go on, `touch` which tiles share an edge; they differ only on a board with portals.
     `stat` counts the steps for the level generator, and may cap them. */
  function solve(adj, pos, limit = 2, links = [], stat = { nodes: 0, max: Infinity }, touch = adj) {
    const n = adj.length, p = pos.slice(), used = new Array(n).fill(false), out = [];
    p.forEach(c => { if (c >= 0) used[c] = true; });
    /* steps between tiles, so that a path which can no longer reach the next clue in time is dropped early */
    const far = clue => { const d = new Array(n).fill(99), q = [clue]; d[clue] = 0; for (const c of q) for (const m of adj[c]) if (d[m] > 98) { d[m] = d[c] + 1; q.push(m); } return d; };
    const next = [], dist = pos.map(c => c >= 0 ? far(c) : null), mate = partners(n, links), steps = links.length ? adj.map((_, c) => far(c)) : null;
    for (let i = n - 1, j = -1; i >= 0; i--) { next[i] = j; if (pos[i] >= 0) j = i; }
    /* may fruit i stand on c, as far as the links go? Linked fruits touch; and while a partner is still to come, the path must stay close enough to get back */
    const kept = (i, c) => {
      const m = mate[i]; if (m >= 0 && p[m] >= 0 && !touch[c].includes(p[m])) return false;
      for (const [a, b] of links) if (a < i && b > i && steps[p[a]][c] > b - i + 1) return false;
      return true;
    };
    const go = i => {
      if (out.length >= limit || ++stat.nodes > stat.max) return;
      if (i === n) { out.push(p.slice()); return; }
      const prev = i ? p[i - 1] : -1;
      if (pos[i] >= 0) { if ((!i || adj[prev].includes(pos[i])) && (!steps || kept(i, pos[i]))) go(i + 1); return; }
      const from = i ? adj[prev] : adj.map((_, k) => k);
      for (const c of from) {
        if (used[c]) continue;
        if (next[i] >= 0 && dist[next[i]][c] > next[i] - i) continue;
        if (steps && !kept(i, c)) continue;
        used[c] = true; p[i] = c; go(i + 1); used[c] = false; p[i] = -1;
      }
    };
    go(0);
    return out;
  }

  /* Full validation of a level definition. With `quick` everything but the search for a second solution, which can take a phone a quarter of a second:
     that part is proved for every level before publishing (tools/check_levels.js, run by tools/stamp.py). */
  function validate(level, quick) {
    const { cells, solution, fixed, links = [], portals = [] } = level, n = cells.length, errors = [], ends = portals.flat();
    if (ends.some(e => !(e[0] >= 0 && e[0] < n && e[1] >= 0 && e[1] < 6))) return { ok: false, errors: ['a portal end is off the board'] };
    const { way: adj, touch } = maps(level);
    if (new Set(cells.map(String)).size !== n) errors.push('duplicate tile');
    if (solution.length !== n) errors.push('solution does not cover every tile');
    if (new Set(solution).size !== n) errors.push('two fruits share a tile');
    for (let i = 1; i < n; i++) if (!adj[solution[i - 1]].includes(solution[i])) errors.push('fruit ' + i + ' is not next to the one before it');
    if (!fixed.length) errors.push('no clues');
    if (new Set(links.flat()).size !== links.length * 2) errors.push('a fruit has two partners');
    for (const [a, b] of links) if (!(b - a > 1) || !touch[solution[a]].includes(solution[b])) errors.push('linked fruits ' + a + ' and ' + b + ' do not touch in the solution');
    const middle = ([c, d]) => [cells[c][0] * 2 + DIRS[d][0], cells[c][1] * 2 + DIRS[d][1]].join();
    if (new Set(ends.map(middle)).size !== ends.length) errors.push('two portal ends on one edge');
    portals.forEach(([[a], [b]], i) => {
      if (a === b || touch[a].includes(b)) errors.push('portal ' + (i + 1) + ' leads nowhere new');
      if (portalOf(portals, a, b) !== i) errors.push('two portals join the same tiles');
      if (Math.abs(solution.indexOf(a) - solution.indexOf(b)) !== 1) errors.push('the path does not use portal ' + (i + 1));
    });
    if (errors.length || quick) return { ok: !errors.length, errors };
    const pos = new Array(n).fill(-1); fixed.forEach(f => { pos[f] = solution[f]; });
    const all = solve(adj, pos, 2, links, undefined, touch);
    if (all.length !== 1) errors.push(all.length ? 'more than one solution' : 'no solution');
    else if (String(all[0]) !== String(solution)) errors.push('stored solution is not the unique one');
    return { ok: !errors.length, errors };
  }

  /* Local placement rule: tile empty, touches at least one placed consecutive fruit (only fruit 0, the Apple, may start the path anywhere),
     and touches every consecutive fruit that is already placed, or reaches it through a portal (`adj`). A linked fruit must also touch
     its partner (`touch`), once that is placed: a portal is no substitute there.
     Never looks at the solution, and never refuses a move because it leads to a dead end later. */
  function canPlace(adj, pos, fruit, cell, mate, touch = adj) {
    if (pos[fruit] >= 0 || pos.includes(cell)) return false;
    const before = fruit > 0 ? pos[fruit - 1] : -1, after = fruit < pos.length - 1 ? pos[fruit + 1] : -1;
    if (before < 0 && after < 0 && fruit) return false;
    if (mate && mate[fruit] >= 0 && pos[mate[fruit]] >= 0 && !touch[cell].includes(pos[mate[fruit]])) return false;
    return (before < 0 || adj[cell].includes(before)) && (after < 0 || adj[cell].includes(after));
  }

  function legalMoves(adj, pos, mate, touch = adj) {
    const m = [];
    for (let f = 0; f < pos.length; f++) if (pos[f] < 0) for (let c = 0; c < pos.length; c++) if (canPlace(adj, pos, f, c, mate, touch)) m.push([f, c]);
    return m;
  }

  /* Dependency system: a fruit is supported when an unbroken run of placed consecutive
     fruits links it to a fixed clue or to the Apple, where the path begins. Returns the placed fruits that have lost that link. */
  function unsupported(pos, fixed) {
    const queue = pos[0] >= 0 ? [...fixed, 0] : [...fixed], ok = new Set(queue);
    while (queue.length) {
      const f = queue.pop();
      for (const g of [f - 1, f + 1]) if (g >= 0 && g < pos.length && pos[g] >= 0 && !ok.has(g)) { ok.add(g); queue.push(g); }
    }
    return pos.map((c, f) => f).filter(f => pos[f] >= 0 && !ok.has(f));
  }

  /* Remove one fruit plus everything that depended on it. */
  function removeFruit(pos, fixed, fruit) {
    if (fixed.includes(fruit) || pos[fruit] < 0) return { pos, removed: [] };
    const p = pos.slice(); p[fruit] = -1;
    const lost = unsupported(p, fixed); lost.forEach(f => { p[f] = -1; });
    return { pos: p, removed: [fruit, ...lost] };
  }

  /* Score: one star for finishing; small slips never cost a star. */
  /* Stars depend on one thing: how many times the player had to take back a wrong turn. */
  function stars({ wrong }) { return wrong <= 2 ? 3 : wrong <= 6 ? 2 : 1; }

  const api = { DIRS, LINKS_FROM, PORTALS_FROM, portalCount, portalOf, maps, opposite, linkCount, partners, autoLinks, linksOf, neighbours, solve, validate, canPlace, legalMoves, unsupported, removeFruit, stars };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
