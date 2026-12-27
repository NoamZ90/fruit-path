/* FRUIT PATH – puzzle engine. Pure logic, no DOM. Used by the game, the level generator and the tests.
   A level: { cells:[[q,r],...] axial hex coordinates, solution:[cell index of fruit 0,1,2...], fixed:[fruit indexes given as clues] } */
(function (root) {
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

  function neighbours(cells) {
    const at = new Map(cells.map((c, i) => [c.join(), i]));
    return cells.map(([q, r]) => DIRS.map(([a, b]) => at.get([q + a, r + b].join())).filter(i => i !== undefined));
  }

  /* Every complete filling that agrees with `pos` (fruit -> cell, or -1). Stops after `limit`. */
  function solve(adj, pos, limit = 2) {
    const n = adj.length, p = pos.slice(), used = new Array(n).fill(false), out = [];
    p.forEach(c => { if (c >= 0) used[c] = true; });
    /* steps between tiles, so that a path which can no longer reach the next clue in time is dropped early */
    const far = clue => { const d = new Array(n).fill(99), q = [clue]; d[clue] = 0; for (const c of q) for (const m of adj[c]) if (d[m] > 98) { d[m] = d[c] + 1; q.push(m); } return d; };
    const next = [], dist = pos.map(c => c >= 0 ? far(c) : null);
    for (let i = n - 1, j = -1; i >= 0; i--) { next[i] = j; if (pos[i] >= 0) j = i; }
    const go = i => {
      if (out.length >= limit) return;
      if (i === n) { out.push(p.slice()); return; }
      const prev = i ? p[i - 1] : -1;
      if (pos[i] >= 0) { if (!i || adj[prev].includes(pos[i])) go(i + 1); return; }
      const from = i ? adj[prev] : adj.map((_, k) => k);
      for (const c of from) {
        if (used[c]) continue;
        if (next[i] >= 0 && dist[next[i]][c] > next[i] - i) continue;
        used[c] = true; p[i] = c; go(i + 1); used[c] = false; p[i] = -1;
      }
    };
    go(0);
    return out;
  }

  /* Full validation of a level definition. */
  function validate(level) {
    const { cells, solution, fixed } = level, n = cells.length, adj = neighbours(cells), errors = [];
    if (new Set(cells.map(String)).size !== n) errors.push('duplicate tile');
    if (solution.length !== n) errors.push('solution does not cover every tile');
    if (new Set(solution).size !== n) errors.push('two fruits share a tile');
    for (let i = 1; i < n; i++) if (!adj[solution[i - 1]].includes(solution[i])) errors.push('fruit ' + i + ' is not next to the one before it');
    if (!fixed.length) errors.push('no clues');
    const pos = new Array(n).fill(-1); fixed.forEach(f => { pos[f] = solution[f]; });
    const all = solve(adj, pos, 2);
    if (all.length !== 1) errors.push(all.length ? 'more than one solution' : 'no solution');
    else if (String(all[0]) !== String(solution)) errors.push('stored solution is not the unique one');
    return { ok: !errors.length, errors };
  }

  /* Local placement rule: tile empty, touches at least one placed consecutive fruit,
     and touches every consecutive fruit that is already placed. Never looks at the solution. */
  function canPlace(adj, pos, fruit, cell) {
    if (pos[fruit] >= 0 || pos.includes(cell)) return false;
    const before = fruit > 0 ? pos[fruit - 1] : -1, after = fruit < pos.length - 1 ? pos[fruit + 1] : -1;
    if (before < 0 && after < 0) return false;
    return (before < 0 || adj[cell].includes(before)) && (after < 0 || adj[cell].includes(after));
  }

  function legalMoves(adj, pos) {
    const m = [];
    for (let f = 0; f < pos.length; f++) if (pos[f] < 0) for (let c = 0; c < pos.length; c++) if (canPlace(adj, pos, f, c)) m.push([f, c]);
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
  function stars({ hints, undos, restarts, seconds, tiles }) {
    let cost = hints + undos * 0.25 + restarts * 0.5;
    if (seconds <= tiles * 6) cost -= 0.5;
    return cost <= 1 ? 3 : cost <= 3 ? 2 : 1;
  }

  const api = { neighbours, solve, validate, canPlace, legalMoves, unsupported, removeFruit, stars };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
