/* Coins and fruit collections. The number of coins is never stored: it follows from two lists that only grow.
     paid  = the best stars ever reached on each level (100 coins a star, once in a lifetime; "Erase progress" keeps it)
     skins = the collections bought
   so replaying, reloading or a second phone cannot make coins. The server applies the same rules to every save (settle_purse).
   off = resting: not in the shop for now, but whoever bought it keeps it.
   A new collection: add it here, in that function, and in tools/skins.py. New levels: raise game_rules.levels in the database. */
const COINS_PER_STAR = 100;
const SKINS = [
  { id: 'summer', name: 'Summer Fruits', price: 8000, blurb: 'Sunglasses on, straw hats out. Every fruit is on holiday.' },
  { id: 'chocolate', name: 'Chocolate Fruits', price: 10000, blurb: 'Half fresh fruit, half thick glossy chocolate.' },
  { id: 'pixel', name: 'Pixel Fruits', price: 14000, blurb: 'Straight out of an 8-bit arcade, one square at a time.' },
  { id: 'gummy', name: 'Gummy Fruits', price: 18000, blurb: 'Squishy, juicy jelly sweets with light shining through.' },
  { id: 'halloween', name: 'Halloween Fruits', price: 24000, off: true, blurb: 'Witch hats, bats and pumpkins under a purple moon.' },
  { id: 'frozen', name: 'Frozen Fruits', price: 30000, blurb: 'Snow on top, ice all the way through, and a cold blue glow.' },
  { id: 'golden', name: 'Golden Fruits', price: 40000, blurb: 'Solid gold, polished and sparkling. The rarest fruits there are.' },
];
const Purse = (() => {
  const priceOf = id => (SKINS.find(s => s.id === id) || {}).price;
  const obj = o => o && typeof o === 'object' ? o : {}, arr = a => Array.isArray(a) ? a : [];
  const total = o => Object.values(o).reduce((a, b) => a + b, 0);
  function paid(...saves) {
    const out = {};
    for (const s of saves) for (const m of [obj(s).paid, obj(s).stars]) for (const l in obj(m)) { const v = Math.min(3, Math.max(0, Math.floor(+m[l]) || 0)); if (v && +l >= 1 && +l <= LEVELS.length) out[l] = Math.max(out[l] || 0, v); }
    return out;
  }
  /* A clean purse for `save`, joined with other copies of the same player. Collections of the first copy count first; none is ever paid twice or on credit. */
  function join(save, ...copies) {
    const all = copies.length ? copies : [save], p = paid(save, ...copies), own = []; let coins = total(p) * COINS_PER_STAR;
    for (const s of all) for (const id of arr(obj(s).skins)) { const c = priceOf(id); if (c && !own.includes(id) && c <= coins) { own.push(id); coins -= c; } }
    return { ...save, stars: { ...obj(save.stars) }, paid: p, skins: own, skin: own.includes(save.skin) ? save.skin : '' };
  }
  const coins = s => total(paid(s)) * COINS_PER_STAR - arr(s.skins).reduce((a, id) => a + (priceOf(id) || 0), 0);
  /* The save after buying, or null when it is owned already or there are not enough coins. */
  const buy = (s, id) => { const c = priceOf(id); return !c || SKINS.find(k => k.id === id).off || arr(s.skins).includes(id) || coins(s) < c ? null : { ...s, paid: paid(s), skins: [...arr(s.skins), id] }; };
  return { join, coins, buy, best: (s, l) => paid(s)[l] || 0 };
})();
if (typeof module !== 'undefined') module.exports = { Purse, SKINS };
