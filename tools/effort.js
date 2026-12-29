/* How hard a board is for a person. Somebody who solves it carefully always goes on where the fewest tiles are possible, at either end of any
   stretch of the path, sees at once when a tile can no longer be reached, and tries the rest. The number is how many placements that takes
   until every wrong way is ruled out: an easy board needs little more than its number of tiles. It is measured twice, from A to Z and from Z to A,
   because one of two equal choices may be lucky. */
const E = require('../js/engine.js');
function count1(level, links, max) {
  const { cells, solution, fixed } = level, { way, touch } = E.maps(level), n = cells.length, mate = E.partners(n, links), pos = Array(n).fill(-1), at = Array(n).fill(-1);
  fixed.forEach(f => { pos[f] = solution[f]; at[solution[f]] = f; });
  const far = way.map((_, c) => { const d = Array(n).fill(99), q = [c]; d[c] = 0; for (const x of q) for (const y of way[x]) if (d[y] > 98) { d[y] = d[x] + 1; q.push(y); } return d; });
  let count = 0, found = 0;
  const open = f => { const m = mate[f], near = f && pos[f - 1] >= 0 ? pos[f - 1] : pos[f + 1]; let lo = f - 1, hi = f + 1; while (lo >= 0 && pos[lo] < 0) lo--; while (hi < n && pos[hi] < 0) hi++;
    return way[near].filter(c => at[c] < 0 && (lo < 0 || far[pos[lo]][c] <= f - lo) && (hi >= n || far[pos[hi]][c] <= hi - f) && (!f || pos[f - 1] < 0 || way[c].includes(pos[f - 1])) && (f === n - 1 || pos[f + 1] < 0 || way[c].includes(pos[f + 1]))
      && (m < 0 || (pos[m] >= 0 ? touch[c].includes(pos[m]) : touch[c].some(x => at[x] < 0)))); };
  const lost = () => { for (let c = 0; c < n; c++) if (at[c] < 0) { let k = 0; for (const x of way[c]) { const f = at[x]; if (f < 0 || (f && pos[f - 1] < 0) || (f < n - 1 && pos[f + 1] < 0)) k++; } if (!k || (k < 2 && pos[0] >= 0 && pos[n - 1] >= 0)) return true; } return false; };
  const go = left => {
    if (count > max) return; if (!left) { found++; return; } if (lost()) return; let best = null, bf = -1;
    for (let f = 0; f < n; f++) if (pos[f] < 0 && ((f && pos[f - 1] >= 0) || (f < n - 1 && pos[f + 1] >= 0))) { const o = open(f); if (!best || o.length < best.length) { best = o; bf = f; if (!o.length) return; } }
    for (const c of best) { count++; pos[bf] = c; at[c] = bf; go(left - 1); pos[bf] = -1; at[c] = -1; }
  };
  go(n - fixed.length); return { effort: count, found };
}
module.exports = function effort(level, links = level.links || [], max = 2e5) {
  const m = f => level.cells.length - 1 - f, a = count1(level, links, max), b = count1({ ...level, solution: level.solution.slice().reverse(), fixed: level.fixed.map(m) }, links.map(([x, y]) => [m(y), m(x)]), max);
  return { effort: Math.round(Math.sqrt(a.effort * b.effort)), found: Math.max(a.found, b.found) };
};
