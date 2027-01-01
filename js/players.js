/* Players: each has a name, a fruit and progress of their own. On the game's own web address they are real accounts (online.js) and this
   device keeps a copy, so that a lost connection never stops a game. Otherwise everything is kept on this device; where the game runs inside
   Claude and the visitor may save there, it is also kept in a private corner of their account, so it follows them to other devices. */
const Players = (() => {
  const KEY = 'fruitpath.players', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const net = Online.on;
  let { list = [], cur = null } = read(), col = null, cloud = false, onMerge = () => {}, onList = () => {};
  const live = () => list.filter(p => !p.gone).sort((a, b) => b.at - a.at), get = id => list.find(p => p.id === id && !p.gone);
  if (!get(cur) || (net && cur !== Online.id())) cur = null;
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify({ list, cur })); } catch (e) { /* storage blocked */ } };
  const plain = s => { const { tour, toured, ...rest } = s; return JSON.parse(JSON.stringify(tour ? { ...rest, ...tour } : rest)); };   // a preview is never saved as progress
  const sorted = o => o && typeof o === 'object' ? Object.keys(o).sort().reduce((r, k) => (r[k] = sorted(o[k]), r), {}) : o;
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  /* Two copies of one player: best stars, furthest level, every hint used on either. After "Erase progress" (a higher era) the erased copy wins. */
  const merge = (a, b, bNewer) => Purse.join(blend(a, b, bNewer), b, a);      // coins and collections follow the player whatever happens to the levels
  function blend(a, b, bNewer) {
    const ea = a.era || 0, eb = b.era || 0; if (ea !== eb) return ea > eb ? a : b;
    const out = bNewer ? { ...a, ...b } : { ...b, ...a }; out.stars = { ...a.stars };
    for (const l in b.stars) out.stars[l] = Math.max(out.stars[l] || 0, b.stars[l]);
    out.unlocked = Math.max(a.unlocked, b.unlocked); return Object.assign(out, Purse.hintsLeft(a, b));
  }
  /* Passwords are never kept: only a salted, slow one-way hash, enough to tell whether a typed password is the right one. */
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), ROUNDS = 210000;
  async function hash(pass, salt, rounds) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(salt.match(/../g), h => parseInt(h, 16)), iterations: rounds }, k, 256));
  }
  async function lockOf(pass) { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); return { salt, rounds: ROUNDS, hash: await hash(pass, salt, ROUNDS) }; }
  const fold = n => n.normalize('NFC').toLowerCase(), named = n => live().find(p => fold(p.name) === fold(n));
  let misses = 0, restUntil = 0;
  const pack = p => ({ name: p.name, fruit: p.fruit, save: JSON.stringify(p.save), lock: p.lock ? JSON.stringify(p.lock) : '', at: p.at, gone: !!p.gone });
  const jobs = {};                                                             // one write at a time per player, a moment after the last change
  function push(p, ms = 1200) {
    if (net) return send(ms);
    if (!col) return; const j = jobs[p.id] = jobs[p.id] || {}; clearTimeout(j.t); j.p = p; if (j.busy) { j.again = true; return; }
    j.t = setTimeout(async () => { j.t = 0; j.busy = true; try { await col.doc(p.id).set(pack(list.find(x => x.id === p.id) || p)); if (!cloud) { cloud = true; onList(); } } catch (e) { cloud = false; onList(); } j.busy = false; if (j.again) { j.again = false; push(p); } }, ms);
  }
  /* online: the latest save goes up a moment after a change; if that fails it is tried again when the connection returns */
  let sendT = 0, sending = null, dirty = !!(net && get(cur) && get(cur).dirty);
  const mark = d => { dirty = d; const p = get(cur); if (p && !!p.dirty !== d) { p.dirty = d; write(); } };
  function send(ms = 1200) { mark(true); clearTimeout(sendT); sendT = setTimeout(upload, ms); }
  async function upload(last) {
    clearTimeout(sendT); if (sending && !last) return sending.finally(() => { if (dirty) send(300); }); const p = get(cur); if (!p || !dirty) return;
    const s = p.save; sending = Online.push(s, last === true).then(() => { cloud = true; if (get(cur) === p && p.save === s) mark(false); else if (get(cur) === p) send(300); }, e => { if (get(cur) !== p) return; if (e.code === 'switched') return send(300); cloud = false; if (e.code === 'logged_out') ended(); else { clearTimeout(sendT); sendT = setTimeout(upload, 20000); } }).finally(() => { sending = null; onList(); });
    return sending;
  }
  let lapsed = '', edits = 0;                                                  // edits: counts what was played here, to tell whether an answer is older than that
  function ended() { lapsed = (get(cur) || {}).name || ''; cur = null; write(); onMerge(null); }   // the login is no longer valid; the copy stays until the next login
  function arrive(r, played) {                                                         // a player as the server has it, joined with this device's copy
    let p = list.find(x => x.id === r.id); const s = { stars: {}, unlocked: 1, hints: 3, ...r.save };
    if (!p) { p = { id: r.id, save: s, at: 0, dirty: false }; list.push(p); } const before = p.save, m = p.dirty || played ? merge(before, s, false) : s;
    Object.assign(p, { name: r.name, fruit: r.fruit, save: m, at: Date.now(), mail: r.mail_ok }); cur = p.id; dirty = !!p.dirty; write(); cloud = true;
    if (!same(m, s)) send(0); else mark(false); return !same(m, before);
  }
  async function sync() {
    if (!cur) return; const who = cur, was = edits, open = dirty || !!sending;                     // something of ours may still be on its way: then the answer may be older
    try { const r = await Online.pull(); if (cur !== who) return; if (arrive(r, open || edits !== was)) onMerge(get(cur).save); onList(); }
    catch (e) { if (cur !== who || e.code === 'switched') return; cloud = false; if (e.code === 'logged_out') ended(); onList(); }
  }
  const flush = () => net ? dirty && upload(true) : Object.values(jobs).forEach(j => { if (j.t) { clearTimeout(j.t); push(j.p, 0); } });
  function take(snap) {
    if (snap.metadata && snap.metadata.fromCache) return;                      // may be old: wait for the real answer
    const seen = new Set(); let changed = false;
    snap.docs.forEach(d => {
      const r = d.data(); let s, k = null; try { s = JSON.parse(r.save); k = r.lock ? JSON.parse(r.lock) : null; } catch (e) { return; } if (!s || typeof s.unlocked !== 'number') return;
      seen.add(d.id); const p = list.find(x => x.id === d.id);
      if (!p) { list.push({ id: d.id, name: String(r.name).slice(0, 14), fruit: +r.fruit || 0, save: s, lock: k, at: +r.at || 0, gone: !!r.gone }); changed = true; return; }
      if (p.gone || r.gone) { if (!p.gone) { p.gone = true; changed = true; if (cur === p.id) { cur = null; onMerge(null); } } else if (!r.gone) push(p); return; }
      if (k && !p.lock) { p.lock = k; changed = true; } else if (p.lock && !k) push(p);
      const m = merge(p.save, s, r.at > p.at);
      if (!same(m, p.save)) { p.save = m; p.at = Math.max(p.at, r.at); changed = true; if (cur === p.id) onMerge(m); }
      if (!same(m, s)) push(p);
    });
    list.forEach(p => { if (!seen.has(p.id) && !p.gone) push(p); });
    if (seen.size) cloud = true; write(); if (changed || seen.size) onList();
  }
  async function connect() {
    if (net) { addEventListener('online', sync); addEventListener('visibilitychange', () => document.hidden || sync()); return sync(); }
    if (!self.claude || !claude.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id(); if (!id) return;
      const c = db.collection('data/users/' + id); c.onSnapshot(s => { col = c; take(s); }, () => { cloud = false; onList(); });
    } catch (e) { /* this device only */ }
  }
  addEventListener('visibilitychange', () => document.hidden && flush()); addEventListener('pagehide', flush);
  return {
    net, live, get, lapsed: () => lapsed, cur: () => get(cur), cloud: () => cloud, connect,
    on(m, l) { onMerge = m; onList = l; },
    taken: n => !net && !!named(n),
    /* right name and password -> the player; otherwise null, or the seconds left to wait after five misses */
    async login(name, pass) {
      if (net) { try { arrive(await Online.login(name, pass)); return get(cur); } catch (e) { if (e.status === 400) return null; throw e; } }
      const rest = Math.ceil((restUntil - Date.now()) / 1000); if (rest > 0) return rest;
      const p = named(name), k = p && p.lock, got = await hash(pass, k ? k.salt : '00112233445566778899aabbccddeeff', k ? k.rounds : ROUNDS);
      if (k && got === k.hash) { misses = 0; cur = p.id; write(); return p; }
      if (++misses >= 5) { misses = 0; restUntil = Date.now() + 30000; } return null;
    },
    async logout() {
      if (net) { if (dirty) await upload(); if (dirty) return false; Online.logout(); list = list.filter(p => p.id !== cur); } else flush();
      cur = null; write(); return true;
    },
    async email(m, pass) { await Online.email(m, pass); const p = get(cur); if (p) { p.mail = !!m; write(); } },      // '' takes it back
    google: Online.google, back: Online.back, travel: Online.travel,
    hasGoogle: () => !!(get(cur) && get(cur).google),
    async askGoogle() { const p = get(cur); if (!Online.google || !p) return; const r = await Online.linked(); if (p === get(cur)) { p.google = r.google; p.bare = !r.password; write(); } },
    bare: () => !!(get(cur) && get(cur).bare),                                     // signed up with Google and has no password
    async join(t, name, fruit, save) { const r = await Online.join(t, name, fruit, plain(save)); if (r.row) { arrive(r.row); const p = get(cur); p.google = p.bare = true; write(); } return { code: r.code }; },
    async firstPassword(pass, t) { const code = await Online.firstPassword(pass, t), p = get(cur); if (p) { p.bare = false; write(); } return { code }; },
    async link(t) { await Online.link(t); const p = get(cur); if (p) { p.google = true; write(); } },
    async unlink(pass) { await Online.unlink(pass); const p = get(cur); if (p) { p.google = false; write(); } },
    async enter(t) { arrive(await Online.enter(t)); const p = get(cur); p.google = true; write(); await this.askGoogle().catch(() => {}); return p; },
    hasMail: () => !!(get(cur) && get(cur).mail),
    recover: (name, code, pass) => Online.recover(name, code, pass),
    async protect(pass) { const p = get(cur); if (!p) return; p.lock = await lockOf(pass); p.at = Date.now(); write(); push(p, 0); },
    async create(name, fruit, save, pass, email) {
      if (net) { const code = await Online.signup(name, pass, fruit, plain(save), email); try { arrive(await Online.login(name, pass)); } catch (e) { /* the player exists; the code must still be shown */ } return { code }; }
      const lock = await lockOf(pass), p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, fruit, save: plain(save), lock, at: Date.now() }; list.push(p); cur = p.id; write(); push(p, 0); return p; },
    async remove(id, pass) { if (net) { await Online.remove(pass); clearTimeout(sendT); list = list.filter(p => p.id !== id); cur = null; dirty = false; write(); return; } const p = get(id); if (!p) return; p.gone = true; p.at = Date.now(); if (cur === id) cur = null; write(); push(p, 0); },
    /* after a purchase: send it now and read back what the server accepted */
    async confirm() { if (net && get(cur)) { await upload(); await sync(); } },
    /* Opens a chest. What was played and bought here goes up first, so that the server counts the same coins. If the answer is lost on the way,
       the difference between the two records tells what was inside: a chest is never opened for nothing. */
    async chest(buy) {
      const p = get(cur); if (!net || !p) throw Object.assign(new Error('logged_out'), { code: 'logged_out' });
      const lost = () => Object.assign(new Error('offline'), { code: 'offline' }), was = Purse.box(p.save); await upload(); if (get(cur) !== p) return null; if (dirty) await upload(); if (dirty) throw lost();
      let r; try { r = await Online.chest(buy); } catch (e) {
        if (get(cur) !== p) return null; if (e.code !== 'offline') { if (e.code === 'logged_out') ended(); else sync(); throw e; }
        await sync(); if (get(cur) !== p) return null; const c = Purse.box(p.save); if (c.k !== was.k + 1) throw e; return { coins: c.won - was.won, hints: c.hints - was.hints, save: p.save };
      }
      if (get(cur) !== p) return null; edits++; p.save = merge(p.save, r.save, true); p.at = Date.now(); write(); if (!same(p.save, r.save)) send(0); cloud = true; return { coins: r.coins, hints: r.hints, save: p.save };
    },
    keep(save) { const p = get(cur), s = plain(save); if (!p || same(s, p.save)) return; edits++; p.save = s; p.at = Date.now(); write(); push(p); },
  };
})();
