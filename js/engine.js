/* FRUIT PATH – puzzle engine. Pure logic, no DOM. Used by the game, the level generator and the tests.
   A level: { cells:[[q,r],...] axial hex coordinates, solution:[cell index of fruit 0,1,2...], fixed:[fruit indexes given as clues],
     links:[[a,b],...] pairs of linked fruits, which must stand on tiles that share an edge (level 101 and up) } */
(function (root) {
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  function neighbours(cells) {
    const at = new Map(cells.map((c, i) => [c.join(), i]));
    return cells.map(([q, r]) => DIRS.map(([a, b]) => at.get([q + a, r + b].join())).filter(i => i !== undefined));
  }

  /* Linked Fruits: how many pairs a level has. Every level from 101 on has at least one; the number keeps growing with new worlds. */
  const LINKS_FROM = 101;
  const linkCount = l => l < LINKS_FROM ? 0 : l <= 120 ? 1 : l <= 130 ? 1 + (l % 2 === 0) : l <= 150 ? 2 + (l > 140 ? l % 2 === 0 : l % 3 === 0) : Math.min(6, 3 + Math.floor((l - 151) / 25));
  /* fruit -> its partner, or -1 */
  const partners = (n, links = []) => { const w = new Array(n).fill(-1); links.forEach(([a, b]) => { w[a] = b; w[b] = a; }); return w; };
  /* A new level that comes without pairs still gets them: spread along the path, taken from its own solution, so it stays solvable. */
  function autoLinks({ cells, solution, fixed }, count) {
    const adj = neighbours(cells), n = cells.length, out = [], all = [];
    for (let a = 0; a < n; a++) for (let b = a + 3; b < n; b++) if (adj[solution[a]].includes(solution[b])) all.push([a, b]);
    const clue = f => fixed.includes(f), worth = ([a, b]) => { const near = Math.min(9, ...out.flat().flatMap(f => [Math.abs(f - a), Math.abs(f - b)])); return near * 3 + Math.min(b - a, 12) - 20 * (clue(a) + clue(b)); };
    while (out.length < count) { const free = all.filter(p => !out.flat().some(f => p.includes(f))); if (!free.length) break; out.push(free.reduce((x, y) => worth(y) > worth(x) ? y : x)); }
    return out.sort((x, y) => x[0] - y[0]);
  }

  /* the pairs of level number l, whether they were chosen by the generator or not */
  const linksOf = (level, l) => l < LINKS_FROM ? [] : level.links && level.links.length ? level.links : autoLinks(level, linkCount(l));

  /* Every complete filling that agrees with `pos` (fruit -> cell, or -1) and keeps all linked fruits together. Stops after `limit`.
     `stat` counts the steps for the level generator, and may cap them. */
  function solve(adj, pos, limit = 2, links = [], stat = { nodes: 0, max: Infinity }) {
    const n = adj.length, p = pos.slice(), used = new Array(n).fill(false), out = [];
    p.forEach(c => { if (c >= 0) used[c] = true; });
    /* steps between tiles, so that a path which can no longer reach the next clue in time is dropped early */
    const far = clue => { const d = new Array(n).fill(99), q = [clue]; d[clue] = 0; for (const c of q) for (const m of adj[c]) if (d[m] > 98) { d[m] = d[c] + 1; q.push(m); } return d; };
    const next = [], dist = pos.map(c => c >= 0 ? far(c) : null), mate = partners(n, links), steps = links.length ? adj.map((_, c) => far(c)) : null;
    for (let i = n - 1, j = -1; i >= 0; i--) { next[i] = j; if (pos[i] >= 0) j = i; }
    /* may fruit i stand on c, as far as the links go? Linked fruits touch; and while a partner is still to come, the path must stay close enough to get back */
    const kept = (i, c) => {
      const m = mate[i]; if (m >= 0 && p[m] >= 0 && !adj[c].includes(p[m])) return false;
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

  /* Full validation of a level definition. */
  function validate(level) {
    const { cells, solution, fixed, links = [] } = level, n = cells.length, adj = neighbours(cells), errors = [];
    if (new Set(cells.map(String)).size !== n) errors.push('duplicate tile');
    if (solution.length !== n) errors.push('solution does not cover every tile');
    if (new Set(solution).size !== n) errors.push('two fruits share a tile');
    for (let i = 1; i < n; i++) if (!adj[solution[i - 1]].includes(solution[i])) errors.push('fruit ' + i + ' is not next to the one before it');
    if (!fixed.length) errors.push('no clues');
    if (new Set(links.flat()).size !== links.length * 2) errors.push('a fruit has two partners');
    for (const [a, b] of links) if (!(b - a > 1) || !adj[solution[a]].includes(solution[b])) errors.push('linked fruits ' + a + ' and ' + b + ' do not touch in the solution');
    if (errors.length) return { ok: false, errors };
    const pos = new Array(n).fill(-1); fixed.forEach(f => { pos[f] = solution[f]; });
    const all = solve(adj, pos, 2, links);
    if (all.length !== 1) errors.push(all.length ? 'more than one solution' : 'no solution');
    else if (String(all[0]) !== String(solution)) errors.push('stored solution is not the unique one');
    return { ok: !errors.length, errors };
  }

  /* Local placement rule: tile empty, touches at least one placed consecutive fruit,
     and touches every consecutive fruit that is already placed. A linked fruit must also touch its partner, once that is placed.
     Never looks at the solution, and never refuses a move because it leads to a dead end later. */
  function canPlace(adj, pos, fruit, cell, mate) {
    if (pos[fruit] >= 0 || pos.includes(cell)) return false;
    const before = fruit > 0 ? pos[fruit - 1] : -1, after = fruit < pos.length - 1 ? pos[fruit + 1] : -1;
    if (before < 0 && after < 0) return false;
    if (mate && mate[fruit] >= 0 && pos[mate[fruit]] >= 0 && !adj[cell].includes(pos[mate[fruit]])) return false;
    return (before < 0 || adj[cell].includes(before)) && (after < 0 || adj[cell].includes(after));
  }

  function legalMoves(adj, pos, mate) {
    const m = [];
    for (let f = 0; f < pos.length; f++) if (pos[f] < 0) for (let c = 0; c < pos.length; c++) if (canPlace(adj, pos, f, c, mate)) m.push([f, c]);
    return m;
  }

  /* Dependency system: a fruit is supported when an unbroken run of placed consecutive
     fruits links it to a fixed clue. Returns the placed fruits that have lost that link. */
  function unsupported(pos, fixed) {
    const ok = new Set(fixed), queue = [...fixed];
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

  const api = { LINKS_FROM, linkCount, partners, autoLinks, linksOf, neighbours, solve, validate, canPlace, legalMoves, unsupported, removeFruit, stars };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
