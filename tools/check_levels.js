/* Refuses to publish a broken level. Run by tools/stamp.py; on its own: node tools/check_levels.js
   Every level: one solution, the stored one. From level 101 on also: at least Engine.linkCount(level) pairs of Linked Fruits, each touching in the solution.
   A level with portals: as many as planned, none that can be avoided, and no clue standing at a gate. */
const fs = require('fs'), path = require('path'), E = require('../js/engine.js');
const { LEVELS, FRUITS, SUPER_HARD } = new Function(fs.readFileSync(path.join(__dirname, '../js/levels.js'), 'utf8') + ';return { LEVELS, FRUITS, SUPER_HARD };')();
let bad = 0, slow = 0; const pairs = {};
LEVELS.forEach((d, i) => {
  const l = i + 1, links = E.linksOf(d, l), wrong = E.validate({ ...d, links }).errors, s = { nodes: 0, max: 5e6 }, pos = d.cells.map(() => -1); d.fixed.forEach(f => { pos[f] = d.solution[f]; });
  const m = E.maps(d), portals = d.portals || []; E.solve(m.way, pos, 2, links, s, m.touch); slow = Math.max(slow, s.nodes);
  if (d.cells.length > FRUITS.length) wrong.push('more tiles than fruits'); if (s.nodes > 1.6e6) wrong.push('takes a phone too long to check');
  if (l < E.LINKS_FROM ? d.links : links.length < E.linkCount(l)) wrong.push(`has ${links.length} linked pairs, needs ${E.linkCount(l)}`);
  if (l <= Math.max(...LEVELS.map((_, i) => E.portalCount(i + 1) ? i + 1 : 0)) && portals.length !== E.portalCount(l)) wrong.push(`has ${portals.length} portals, needs ${E.portalCount(l)}`);
  portals.forEach(([[a], [b]], i) => {
    const w = E.maps(d); w.way[a] = w.way[a].filter(c => c !== b); w.way[b] = w.way[b].filter(c => c !== a); if (E.solve(w.way, pos, 1, links, undefined, w.touch).length) wrong.push(`portal ${i + 1} can be avoided`);
    if (d.fixed.some(f => d.solution[f] === a || d.solution[f] === b)) wrong.push(`a clue gives portal ${i + 1} away`);
  });
  if (links.length) pairs[links.length] = (pairs[links.length] || 0) + 1; if (wrong.length) { bad++; console.error(`Level ${l}: ${wrong.join('; ')}`); }
});
if (SUPER_HARD.some(l => !(l >= 1 && l <= LEVELS.length))) { bad++; console.error('SUPER_HARD names a level that does not exist'); }
console.log(`${LEVELS.length} levels checked, ${bad} wrong; levels by number of linked pairs: ${JSON.stringify(pairs)}; longest check ${slow} steps`); process.exit(bad ? 1 : 0);
