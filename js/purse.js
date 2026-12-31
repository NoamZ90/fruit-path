/* Coins and fruit collections. The number of coins is never stored: it follows from three records that only grow.
     paid  = the best stars ever reached on each level (100 coins a star, once in a lifetime; "Erase progress" keeps it)
     skins = the collections bought
     more  = how many extra hints were ever bought (save.hints is what is left: 3 to begin with + more - used)
     chest = what the chests brought and cost, as the server wrote it down: won, spent (coins), hints, k (how many were opened)
   so replaying, reloading or a second phone cannot make coins. The server applies the same rules to every save (settle_purse).
   off = resting: not in the shop for now, but whoever bought it keeps it.
   A new collection: add it here, in that function, and in tools/skins.py. New levels: raise game_rules.levels in the database. */
const COINS_PER_STAR = 100, START_HINTS = 3, HINT_PRICE = 1000;                  // the same price stands in settle_purse
const SKINS = [
  { id: 'summer', name: 'Summer Fruits', price: 8000, blurb: 'Sunglasses on, straw hats out. Every fruit is on holiday.' },
  { id: 'chocolate', name: 'Chocolate Fruits', price: 10000, blurb: 'Half fresh fruit, half thick glossy chocolate.' },
  { id: 'pixel', name: 'Pixel Fruits', price: 14000, blurb: 'Straight out of an 8-bit arcade, one square at a time.' },
  { id: 'gummy', name: 'Gummy Fruits', price: 18000, blurb: 'Squishy, juicy jelly sweets with light shining through.' },
  { id: 'halloween', name: 'Halloween Fruits', price: 24000, off: true, blurb: 'Witch hats, bats and pumpkins under a purple moon.' },
  { id: 'frozen', name: 'Frozen Fruits', price: 30000, blurb: 'Snow on top, ice all the way through, and a cold blue glow.' },
  { id: 'golden', name: 'Golden Fruits', price: 40000, blurb: 'Solid gold, polished and sparkling. The rarest fruits there are.' },
];
/* A chest: the server draws one of these (open_chest) and the shop shows the same list, so change both. [chance in %, coins] or [chance, 0] for a hint. */
const CHEST = { price: 750, aDay: 3, odds: [[5, 100], [10, 250], [13, 300], [16, 400], [18, 500], [17, 1000], [3, 2000], [18, 0]] };
const Purse = (() => {
  const priceOf = id => (SKINS.find(s => s.id === id) || {}).price;
  const obj = o => o && typeof o === 'object' ? o : {}, arr = a => Array.isArray(a) ? a : [];
  const total = o => Object.values(o).reduce((a, b) => a + b, 0);
  function paid(...saves) {
    const out = {};
    for (const s of saves) for (const m of [obj(s).paid, obj(s).stars]) for (const l in obj(m)) { const v = Math.min(3, Math.max(0, Math.floor(+m[l]) || 0)); if (v && +l >= 1 && +l <= LEVELS.length) out[l] = Math.max(out[l] || 0, v); }
    return out;
  }
  const bought = s => Math.max(0, Math.floor(+obj(s).more) || 0), box = s => { const c = obj(obj(s).chest), n = k => Math.max(0, Math.floor(+c[k]) || 0); return { k: n('k'), won: n('won'), spent: n('spent'), hints: n('hints') }; }, used = s => START_HINTS + bought(s) + box(s).hints - s.hints;
  const chestOf = (...saves) => saves.reduce((a, s) => obj(s).chest && (!a || box(s).k > box({ chest: a }).k) ? obj(s).chest : a, null);      // the copy that knows of the most chests is the newest
  /* the hints left when two copies of a player meet: everything bought on either, minus the most that was used */
  const hintsLeft = (a, b) => { const more = Math.max(bought(a), bought(b)), chest = chestOf(a, b); return { more, ...(chest && { chest }), hints: Math.max(0, START_HINTS + more + box({ chest }).hints - Math.max(used(a), used(b))) }; };
  /* A clean purse for `save`, joined with other copies of the same player. Collections of the first copy count first; none is ever paid twice or on credit. */
  function join(save, ...copies) {
    const all = copies.length ? copies : [save], p = paid(save, ...copies), own = [], chest = chestOf(save, ...copies), c = box({ chest }); let coins = total(p) * COINS_PER_STAR + c.won - c.spent, more = 0;
    for (const s of all) { for (const id of arr(obj(s).skins)) { const c = priceOf(id); if (c && !own.includes(id) && c <= coins) { own.push(id); coins -= c; } }
      while (more < bought(s) && coins >= HINT_PRICE) { more++; coins -= HINT_PRICE; } }
    return { ...save, ...(chest && { chest }), more, hints: Math.max(0, save.hints + more - bought(save) + c.hints - box(save).hints), stars: { ...obj(save.stars) }, paid: p, skins: own, skin: own.includes(save.skin) ? save.skin : '' };
  }
  const coins = s => total(paid(s)) * COINS_PER_STAR + box(s).won - box(s).spent - arr(s.skins).reduce((a, id) => a + (priceOf(id) || 0), 0) - bought(s) * HINT_PRICE;
  /* The save after buying, or null when it is owned already or there are not enough coins. */
  const buy = (s, id) => { const c = priceOf(id); return !c || SKINS.find(k => k.id === id).off || arr(s.skins).includes(id) || coins(s) < c ? null : { ...s, paid: paid(s), skins: [...arr(s.skins), id] }; };
  /* The save with one more hint, or null when there are not enough coins. */
  const buyHint = s => coins(s) < HINT_PRICE ? null : { ...s, paid: paid(s), more: bought(s) + 1, hints: s.hints + 1 };
  return { join, coins, box, buy, buyHint, hintsLeft, best: (s, l) => paid(s)[l] || 0 };
})();
if (typeof module !== 'undefined') module.exports = { Purse, SKINS, CHEST };
