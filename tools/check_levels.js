/* Refuses to publish a broken level. Run by tools/stamp.py; on its own: node tools/check_levels.js
   Every level: one solution, the stored one. From level 101 on also: at least Engine.linkCount(level) pairs of Linked Fruits, each touching in the solution. */
const fs = require('fs'), path = require('path'), E = require('../js/engine.js');
const { LEVELS, FRUITS } = new Function(fs.readFileSync(path.join(__dirname, '../js/levels.js'), 'utf8') + ';return { LEVELS, FRUITS };')();
let bad = 0, slow = 0; const pairs = {};
LEVELS.forEach((d, i) => {
  const l = i + 1, links = E.linksOf(d, l), wrong = E.validate({ ...d, links }).errors, s = { nodes: 0, max: 5e6 }, pos = d.cells.map(() => -1); d.fixed.forEach(f => { pos[f] = d.solution[f]; });
  E.solve(E.neighbours(d.cells), pos, 2, links, s); slow = Math.max(slow, s.nodes);
  if (d.cells.length > FRUITS.length) wrong.push('more tiles than fruits'); if (s.nodes > 1.6e6) wrong.push('takes a phone too long to check');
  if (l < E.LINKS_FROM ? d.links : links.length < E.linkCount(l)) wrong.push(`has ${links.length} linked pairs, needs ${E.linkCount(l)}`);
  if (links.length) pairs[links.length] = (pairs[links.length] || 0) + 1; if (wrong.length) { bad++; console.error(`Level ${l}: ${wrong.join('; ')}`); }
});
console.log(`${LEVELS.length} levels checked, ${bad} wrong; levels by number of linked pairs: ${JSON.stringify(pairs)}; longest check ${slow} steps`); process.exit(bad ? 1 : 0);
