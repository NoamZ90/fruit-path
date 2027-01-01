/* Where the app keeps things. The game itself writes to localStorage, as on the web; iOS may empty that when the phone is short of space.
   So every change is also kept in the app's own settings, and the login goes to the Keychain and never touches localStorage.
   `prefs` and `vault` are the Capacitor plugins, handed in so that this file can be tested without a phone. */
export const LOGIN = 'fruitpath.session', REV = 'fruitpath.rev', SHOT = 'snapshot', OUT = 'loggedout', MINE = /^fruitpath\./;

export function makeStore({ prefs, vault, box = localStorage, wait = 150 }) {
  const P = Storage.prototype, g = P.getItem, w = P.setItem, d = P.removeItem, get = k => g.call(box, k), set = (k, v) => w.call(box, k, v), del = k => d.call(box, k);
  let login = null, timer = 0, rev = 0, good = {}, turn = 0, line = Promise.resolve(), ready = false;
  const later = job => (line = line.then(job).catch(e => console.warn('store', e && e.message)));
  const all = () => { const d = {}; for (let i = 0; i < box.length; i++) { const k = box.key(i); if (MINE.test(k) && k !== REV && k !== LOGIN) d[k] = get(k); } return d; };
  const flush = () => { clearTimeout(timer); timer = 0; if (!ready || (+get(REV) || 0) < rev) return line;      // emptied while the app was open: the copy is the good one
    good = all(); const value = JSON.stringify({ rev: +get(REV) || 0, data: good }); return later(() => prefs.set({ key: SHOT, value })); };
  /* iOS emptied localStorage while the app was open: what the last copy held comes back before the next change is written, or that change would pass for everything there is */
  const mend = () => { if (!ready || (+get(REV) || 0) >= rev) return; for (const [k, v] of Object.entries(good)) if (get(k) === null) set(k, v); set(REV, String(rev)); };
  /* Logged out is logged out: should the Keychain not let go of the login, a note stays behind, and the next start tries again instead of using it. */
  const forget = () => { const t = ++turn; return later(async () => { await prefs.set({ key: OUT, value: '1' }); await vault.remove(LOGIN); if (t === turn) await prefs.remove({ key: OUT }); }); };
  const remember = v => { turn++; return later(async () => { await vault.set(LOGIN, v); await prefs.remove({ key: OUT }); }); };
  const changed = () => { rev = Math.max(rev, +get(REV) || 0) + 1; set(REV, String(rev)); if (!timer) timer = setTimeout(flush, wait); };
  return {
    /* Before the game starts: bring back whatever localStorage has lost. */
    async wake() {
      const { value } = await prefs.get({ key: SHOT }); let shot = null; try { shot = JSON.parse(value); } catch (e) { /* damaged: what is in localStorage counts */ }
      const copy = shot && typeof shot.data === 'object' && shot.data, out = (await prefs.get({ key: OUT })).value;
      if (copy && shot.rev > (+get(REV) || 0)) { for (const k of Object.keys(all())) del(k); for (const [k, v] of Object.entries(copy)) if (MINE.test(k) && k !== LOGIN) set(k, v); set(REV, String(shot.rev)); }
      /* The Keychain outlives the app. After a new installation nobody should find the previous login. */
      if (out || (!copy && !Object.keys(all()).length)) await vault.remove(LOGIN).then(() => out && prefs.remove({ key: OUT })).catch(() => {});
      else { const s = await vault.get(LOGIN, false).catch(() => null); login = typeof s === 'string' ? s : null; }
      const old = get(LOGIN); if (old) { login = login || old; await vault.set(LOGIN, login); del(LOGIN); }
      rev = +get(REV) || 0; ready = true; await flush();
    },
    flush,
    getItem: k => k === LOGIN ? login : get(k),
    setItem(k, v) { v = String(v); if (k === LOGIN) { login = v; remember(v); return; } mend(); if (get(k) === v) return; set(k, v); if (MINE.test(k)) changed(); },
    removeItem(k) { if (k === LOGIN) { login = null; forget(); return; } mend(); if (get(k) === null) return; del(k); if (MINE.test(k)) changed(); },
    settled: () => line,
  };
}

/* The game goes on calling localStorage; those calls land in the store above. */
export function takeOver(store, box = localStorage) {
  const P = Storage.prototype, was = { getItem: P.getItem, setItem: P.setItem, removeItem: P.removeItem };
  for (const n of Object.keys(was)) P[n] = function (...a) { return this === box ? store[n](...a) : was[n].apply(this, a); };
}
