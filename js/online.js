/* Accounts on the game's own server (Supabase). Used when the game runs on its own web address; inside Claude, pages may not
   reach other servers, so there players are kept on the device instead (players.js). The key below is meant to be public. */
const Online = (() => {
  const URL = 'https://rpavqalhezlftcnnymyl.supabase.co', PUBLIC_KEY = 'sb_publishable_oLhif9yZWIrcLQMnSZ7G9w_DX0eea7k';
  const on = !/(^|\.)(claude\.ai|claudeusercontent\.com|claude\.com)$/.test(location.hostname) && !self.claude && self === top && !/[?&]offline\b/.test(location.search);
  /* The id Google gives the game (public, it stands in the address of Google's own page). While it is empty nothing about Google shows. Not inside the phone app: Google refuses to open there. */
  const GOOGLE_ID = '714924909957-5c8qms2dv1b650cj3rgrku5411bt3ql0.apps.googleusercontent.com', TRIP = 'fruitpath.trip', google = on && !!GOOGLE_ID && !self.Capacitor;
  const KEY = 'fruitpath.session';
  const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };   // storage may be blocked
  let ses = kept();
  const keep = s => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ } };
  const fail = (code, status = 0) => Object.assign(new Error(code), { code, status });
  async function call(path, { method = 'POST', body, token, keepalive } = {}) {
    let r, j = null; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try { r = await fetch(URL + path, { method, keepalive, signal: stop.signal, headers: { apikey: PUBLIC_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) }); const s = await r.text(); j = s ? JSON.parse(s) : null; }
    catch (e) { throw fail('offline'); } finally { clearTimeout(t); }
    if (!r.ok) throw Object.assign(fail((j && (j.error_code || j.code || j.error)) + '', r.status), { why: j && j.message, body: j }); return j;
  }
  const session = j => ({ token: j.access_token, refresh: j.refresh_token, until: Date.now() + j.expires_in * 1000 - 60000, id: j.user.id });
  /* A mark of this phone for every player who has logged in here: wrong guesses made on other phones then cannot lock the player out on this one. */
  const MARKS = 'fruitpath.devices', markOf = n => n.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const marks = () => { try { return JSON.parse(localStorage.getItem(MARKS)) || {}; } catch (e) { return {}; } };
  const mark = (name, d) => { if (d) try { localStorage.setItem(MARKS, JSON.stringify(Object.fromEntries([...Object.entries(marks()).filter(([k]) => k !== markOf(name)), [markOf(name), d]].slice(-12)))); } catch (e) { /* storage blocked */ } };
  /* Counts logins and logouts. An answer that was asked for before the last of them belongs to somebody who is not here any more, and is thrown away. */
  let turn = 0, renewing = null; const become = s => { turn++; keep(s); }, still = t => { if (t !== turn) throw fail('switched'); };
  /* Another window of the game may have renewed the login since: always go on with the newest one, or the server would end both. */
  const newest = () => { const k = kept(), better = !!(k && ses && k.id === ses.id && k.until > ses.until); if (better) ses = k; return better; };
  function token(force) {
    if (newest()) force = false;
    if (!ses) return Promise.reject(fail('logged_out'));
    if (!force && Date.now() < ses.until) return Promise.resolve(ses.token);
    const t = turn; if (renewing && renewing.t === t) return renewing.job;
    const job = call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: ses.refresh } }).then(j => { still(t); keep(session(j)); return ses.token; })
      .catch(e => { still(t); if (e.status >= 400 && e.status < 500 && newest()) return ses.token; if ([400, 401, 403].includes(e.status) && /refresh_token|session|user_|bad_jwt|validation/.test(e.code)) { keep(null); throw fail('logged_out'); } throw e; }).finally(() => { if (renewing && renewing.t === t) renewing = null; });
    renewing = { t, job }; return job;
  }
  async function mine(path, o = {}) {
    const t = turn, go = async force => { const k = await token(force); still(t); try { return await call(path, { ...o, token: k }); } finally { still(t); } };
    try { return await go(); } catch (e) { if (e.status !== 401) throw e; return go(true); }
  }
  const row = () => '/rest/v1/players?user_id=eq.' + ses.id, act = (body, token) => call('/functions/v1/account', { body, token });
  /* To Google's page and back. The phone keeps a secret number and sends only its mark along; what comes back in the address counts only together with that number,
     and only if this phone really went. The address is wiped at once, so that nothing of it stays in the history. */
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), rand = () => hex(crypto.getRandomValues(new Uint8Array(32)));
  const back = (() => {
    if (!on || !/[#&](id_token|error)=/.test(location.hash) || !/[#&]state=/.test(location.hash)) return null;
    const got = new URLSearchParams(location.hash.slice(1)); let t = null; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* stays */ }
    try { t = JSON.parse(localStorage.getItem(TRIP)); localStorage.removeItem(TRIP); } catch (e) { /* storage blocked */ }
    return t && t.state === got.get('state') && Date.now() - t.at < 900000 ? { ...t, pass: got.get('id_token') || '' } : null;
  })();
  /* what stands in for a password: the typed one, or what Google just gave back to a player who has none */
  const proof = how => how && typeof how === 'object' ? { provider: 'google', pass: how.pass, nonce: how.nonce } : { password: how };
  async function travel(what, password, more) {
    const nonce = rand(), state = rand(), seal = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)));
    const ticket = what === 'link' ? (await act({ action: 'link_start', provider: 'google', password, seal }, await token())).ticket : undefined;
    try { localStorage.setItem(TRIP, JSON.stringify({ ...more, what, nonce, state, ticket, id: ses && ses.id, at: Date.now() })); } catch (e) { throw fail('storage'); }
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: GOOGLE_ID, redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ''), response_type: 'id_token', scope: 'openid', prompt: 'select_account', state, nonce: seal }));
  }
  return {
    google, back, travel,
    async enter({ pass, nonce }) { const j = await act({ action: 'login_with', provider: 'google', pass, nonce }); become(session(j)); const r = await this.pull(); mark(r.name, j.device); return r; },
    async link({ pass, nonce, ticket }) { await act({ action: 'link', provider: 'google', pass, nonce, ticket }, await token()); },
    async unlink(password) { await act({ action: 'unlink', provider: 'google', password }, await token()); },
    linked: async () => { const r = await act({ action: 'linked' }, await token()); return { google: r.linked.includes('google'), password: r.password !== false }; },
    /* a new player without a password. Logged in at once; should that fail, the code is still there to be shown */
    async join({ who, ticket }, name, fruit, save) { const j = await act({ action: 'signup', provider: 'google', who, ticket, name, fruit, save }); if (!j.access_token) return { code: j.code }; become(session(j)); mark(name, j.device); return { code: j.code, row: await this.pull().catch(() => null) }; },
    async firstPassword(password, t) { const j = await act({ action: 'first_password', password, ...proof(t) }, await token()); become(session(j)); return j.code; },
    on, id: () => ses && ses.id,
    async login(name, password) { const j = await act({ action: 'login', name, password, device: marks()[markOf(name)] }); become(session(j)); mark(name, j.device); return this.pull(); },          // the server counts the tries
    async signup(name, password, fruit, save, email) { return (await act({ action: 'signup', name, password, fruit, save, email })).code; },
    async email(email, how) { await act({ action: 'email', email, ...proof(how) }, await token()); },
    async recover(name, code, password) { return (await act({ action: 'recover', name, code, password })).code; },
    async pull() { const id = ses && ses.id, r = await mine(row() + '&select=name,fruit,save,mail_ok', { method: 'GET' }); if (!r || !r.length) throw fail('logged_out');
      const name = r[0].name; if (!marks()[markOf(name)]) token().then(t => act({ action: 'device' }, t)).then(j => mark(name, j.device)).catch(() => {});      // logged in before there were marks
      return { id, ...r[0] }; },
    push: (save, keepalive) => mine(row(), { method: 'PATCH', body: { save }, keepalive }),
    chest: buy => mine('/rest/v1/rpc/open_chest', { body: { buy } }),            // the server draws the prize, counts and writes it down
    async remove(how) { await act({ action: 'delete', ...proof(how) }, await token()); become(null); },
    logout() { const t = ses && ses.token; become(null); if (t) call('/auth/v1/logout?scope=local', { token: t }).catch(() => {}); },
  };
})();
