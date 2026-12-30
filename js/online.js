/* Accounts on the game's own server (Supabase). Used when the game runs on its own web address; inside Claude, pages may not
   reach other servers, so there players are kept on the device instead (players.js). The key below is meant to be public. */
const Online = (() => {
  const URL = 'https://rpavqalhezlftcnnymyl.supabase.co', PUBLIC_KEY = 'sb_publishable_oLhif9yZWIrcLQMnSZ7G9w_DX0eea7k';
  const on = !/(^|\.)(claude\.ai|claudeusercontent\.com|claude\.com)$/.test(location.hostname) && !self.claude && self === top && !/[?&]offline\b/.test(location.search);
  const KEY = 'fruitpath.session';
  const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };   // storage may be blocked
  let ses = kept();
  const keep = s => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ } };
  const fail = (code, status = 0) => Object.assign(new Error(code), { code, status });
  async function call(path, { method = 'POST', body, token, keepalive } = {}) {
    let r, j = null; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try { r = await fetch(URL + path, { method, keepalive, signal: stop.signal, headers: { apikey: PUBLIC_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) }); const s = await r.text(); j = s ? JSON.parse(s) : null; }
    catch (e) { throw fail('offline'); } finally { clearTimeout(t); }
    if (!r.ok) throw fail((j && (j.error_code || j.code || j.error)) + '', r.status); return j;
  }
  const session = j => ({ token: j.access_token, refresh: j.refresh_token, until: Date.now() + j.expires_in * 1000 - 60000, id: j.user.id });
  /* A mark of this phone for every player who has logged in here: wrong guesses made on other phones then cannot lock the player out on this one. */
  const MARKS = 'fruitpath.devices', markOf = n => n.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const marks = () => { try { return JSON.parse(localStorage.getItem(MARKS)) || {}; } catch (e) { return {}; } };
  const mark = (name, d) => { if (d) try { localStorage.setItem(MARKS, JSON.stringify(Object.fromEntries([...Object.entries(marks()).filter(([k]) => k !== markOf(name)), [markOf(name), d]].slice(-12)))); } catch (e) { /* storage blocked */ } };
  let renewing = null;
  /* Another window of the game may have renewed the login since: always go on with the newest one, or the server would end both. */
  const newest = () => { const k = kept(), better = !!(k && ses && k.id === ses.id && k.until > ses.until); if (better) ses = k; return better; };
  function token(force) {
    if (newest()) force = false;
    if (!ses) return Promise.reject(fail('logged_out'));
    if (!force && Date.now() < ses.until) return Promise.resolve(ses.token);
    return renewing = renewing || call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: ses.refresh } }).then(j => { keep(session(j)); return ses.token; })
      .catch(e => { if (e.status >= 400 && e.status < 500 && newest()) return ses.token; if ([400, 401, 403].includes(e.status) && /refresh_token|session|user_|bad_jwt|validation/.test(e.code)) { keep(null); throw fail('logged_out'); } throw e; }).finally(() => { renewing = null; });
  }
  async function mine(path, o = {}) { try { return await call(path, { ...o, token: await token() }); } catch (e) { if (e.status !== 401) throw e; return call(path, { ...o, token: await token(true) }); } }
  const row = () => '/rest/v1/players?user_id=eq.' + ses.id, act = (body, token) => call('/functions/v1/account', { body, token });
  return {
    on, id: () => ses && ses.id,
    async login(name, password) { const j = await act({ action: 'login', name, password, device: marks()[markOf(name)] }); keep(session(j)); mark(name, j.device); return this.pull(); },          // the server counts the tries
    async signup(name, password, fruit, save, email) { return (await act({ action: 'signup', name, password, fruit, save, email })).code; },
    async email(email, password) { await act({ action: 'email', email, password }, await token()); },
    async mailCode(name) { await act({ action: 'mail-code', name }); },
    async mailCheck() { await act({ action: 'mail-check' }, await token()); },                      // a code to the player's own address, to see that it is theirs
    async mailConfirm(code) { await act({ action: 'mail-confirm', code }, await token()); },
    async recover(name, code, password) { return (await act({ action: 'recover', name, code, password })).code; },
    async pull() { const r = await mine(row() + '&select=name,fruit,save,mail_ok,mail_sure', { method: 'GET' }); if (!r || !r.length) throw fail('logged_out');
      const name = r[0].name; if (!marks()[markOf(name)]) token().then(t => act({ action: 'device' }, t)).then(j => mark(name, j.device)).catch(() => {});      // logged in before there were marks
      return { id: ses.id, ...r[0] }; },
    push: (save, keepalive) => mine(row(), { method: 'PATCH', body: { save }, keepalive }),
    async remove(password) { await act({ action: 'delete', password }, await token()); keep(null); },
    logout() { const t = ses && ses.token; keep(null); if (t) call('/auth/v1/logout?scope=local', { token: t }).catch(() => {}); },
  };
})();
