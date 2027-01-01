/* What the game itself promises about safety. Run by tools/stamp.py before every publishing, and by GitHub on every change; on its own: node tools/check_security.js [folder]
   Runs the real files with a pretend browser and looks at what they do. The server is tried separately, in the private server repository. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), { execFileSync } = require('child_process');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..')), read = f => fs.readFileSync(path.join(root, f), 'utf8'), HOST = 'https://rpavqalhezlftcnnymyl.supabase.co', PASS = 'orange-river-77';
const tests = [], test = (name, run) => tests.push([name, run]);

/* a phone: storage, clock and network are made up and written down */
function phone({ clock = 0, store = {}, reply } = {}) {
  const box = new Map(Object.entries(store)), sent = [];
  class Clock extends Date { constructor(...a) { a.length ? super(...a) : super(Date.now() + clock); } static now() { return Date.now() + clock; } }
  const C = { Date: Clock, crypto: globalThis.crypto, TextEncoder, URL, AbortController, console, clearTimeout, JSON, Math, Map, Set, setTimeout: (f, ms) => { const t = setTimeout(f, Math.min(ms, 20)); t.unref(); return t; }, localStorage: { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) },
    location: { hostname: 'noamz90.github.io', search: '', protocol: 'https:' }, document: { hidden: false }, addEventListener() {}, fetch: async (url, o = {}) => { sent.push({ url: String(url), ...o }); const [status, body] = await reply(String(url), o); return { ok: status < 300, status, text: async () => body === undefined ? '' : JSON.stringify(body) }; } };
  C.self = C; C.top = C; C.globalThis = C; vm.createContext(C); vm.runInContext(['js/levels.js', 'js/purse.js', 'js/online.js', 'js/players.js'].map(read).join('\n') + '\n;self.X = { Purse, SKINS, Online, Players, LEVELS };', C); return { ...C.X, box, sent, expire: (on = true) => { clock = on ? 3.7e6 : 0; } };
}
const good = (save = { stars: { 1: 3 }, unlocked: 2, hints: 3 }) => (url, o) => url.includes('/functions/') ? [200, JSON.parse(o.body).action === 'signup' ? { code: 'AAAA' } : { device: 'd'.repeat(64), access_token: 'TOKEN-A', refresh_token: 'TOKEN-R', expires_in: 3600, user: { id: 'u1' } }] : o.method === 'GET' ? [200, [{ name: 'Zohar', fruit: 1, save, mail_ok: false }]] : [204];
const plain = o => JSON.parse(JSON.stringify(o));

test('no secret in any file of the game, now or in any earlier version', () => {
  const kinds = { 'secret key': /sb_secret_[\w-]{8,}/, 'signed key': /eyJ[\w-]{16,}\.eyJ[\w-]{16,}/, 'service role': /service_role/, GitHub: /gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{20,}/, 'sk key': /\bsk[-_][A-Za-z0-9_]{24,}/, Amazon: /AKIA[0-9A-Z]{16}/, Google: /AIza[\w-]{35}/, 'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'database address': /postgres(?:ql)?:\/\/\S{8,}/, 'key of a list': /functions\/v1\/(?:roster|backup)\?/ }, me = 'tools/check_security.js', hits = [];
  const look = (name, text) => { for (const [k, r] of Object.entries(kinds)) if (r.test(text)) hits.push(`${k} in ${name}`); };
  look('a test of this test', 'x sb_secret_12345678'); assert.equal(hits.length, 1); hits.length = 0;
  let objects = null; try { objects = execFileSync('git', ['-C', root, 'rev-list', '--objects', 'HEAD', '--', '.'], { maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n').map(l => l.split(/ (.*)/)).filter(([, n]) => n && /\.(js|mjs|json|html|css|md|txt|py|yml|swift|plist)$/.test(n) && !n.includes('node_modules/') && n !== me); } catch (e) { /* a copy without its history */ }
  for (const [h, n] of objects || []) look(n + ' (' + h.slice(0, 7) + ')', execFileSync('git', ['-C', root, 'cat-file', 'blob', h], { maxBuffer: 1e8 }).toString('latin1'));
  const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).forEach(e => { const f = path.join(d, e.name); if (['.git', 'node_modules', 'ios-app'].includes(e.name) || f === me) return; e.isDirectory() ? walk(f) : /\.(js|mjs|json|html|css|md|txt|py|yml)$/.test(e.name) && look(f, read(f)); }); walk('');
  assert.deepEqual(hits, []);
});
test('the page may run its own files only and talk to its own server only', () => {
  const m = read('index.html').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/); assert.ok(m, 'no content policy'); const p = Object.fromEntries(m[1].split(';').map(x => x.trim().split(/ (.*)/)));
  assert.equal(p['default-src'], "'none'"); assert.equal(p['script-src'], "'self'"); assert.equal(p['connect-src'], `'self' ${HOST}`); assert.equal(p['object-src'], "'none'"); assert.equal(p['base-uri'], "'none'");
});
test('what is published holds the game only: no source maps, no server code, no settings files', () => {
  const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => ['.git', 'node_modules', 'ios-app'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]), files = walk('');
  assert.deepEqual(files.filter(f => /\.(map|sql|env|pem|p8|p12|key|log|bak|zip|ts)$|(^|\/)\.env/.test(f)), []); assert.deepEqual(files.filter(f => /\.(js|css)$/.test(f) && f !== 'tools/check_security.js' && /sourceMappingURL|auth\.admin\.|create policy|security definer/i.test(read(f))), []);
});
test('passwords and logins go to the game\'s server only, never in an address, and the password stays nowhere', async () => {
  const g = phone({ reply: good() }); await g.Players.create('Zohar', 1, { stars: {}, unlocked: 1, hints: 3 }, PASS, 'me@example.org'); assert.equal(g.Players.cur().name, 'Zohar'); g.Players.keep({ stars: { 1: 3 }, unlocked: 2, hints: 2 }); await new Promise(r => setTimeout(r, 60));
  await g.Players.login('Zohar', PASS); await g.Players.email('new@example.org', PASS); assert.ok(g.sent.length >= 6); for (const s of g.sent) { assert.ok(s.url.startsWith(HOST + '/'), s.url); assert.doesNotMatch(s.url, /TOKEN|orange|example\.org/); assert.match(s.headers.apikey, /^sb_publishable_/); }
  assert.doesNotMatch(JSON.stringify([...g.box]), /orange-river|example\.org/);
});
test('stored paid things without the coins disappear', () => {
  const { Purse, SKINS } = phone({ reply: good() }), forged = { stars: { 1: 3 }, unlocked: 2, hints: 3, skins: SKINS.map(s => s.id), skin: 'golden', more: 40, coins: 1e9, premium: true }, s = plain(Purse.join(forged)); assert.deepEqual(s.skins, []); assert.equal(s.skin, ''); assert.equal(s.more, 0); assert.equal(Purse.coins({ ...s, coins: 1e9 }), 300);
  assert.equal(Purse.buy(s, 'golden'), null); assert.equal(Purse.buyHint(s), null); assert.equal(Purse.coins({ stars: { 1: 99, 0: 3, 999: 3 }, paid: { 1: 50 } }), 300);
});
test('what the server says wins over what a changed phone says', async () => {
  const mine = { stars: {}, unlocked: 1, hints: 99, skins: ['golden'], skin: 'golden', more: 0 }, store = { 'fruitpath.players': JSON.stringify({ list: [{ id: 'u1', name: 'Zohar', fruit: 1, save: mine, at: 9e15, dirty: false }], cur: 'u1' }), 'fruitpath.session': JSON.stringify({ token: 'TOKEN-A', refresh: 'TOKEN-R', until: 9e15, id: 'u1' }) };
  const g = phone({ store, reply: good({ stars: { 1: 3 }, unlocked: 2, hints: 0, skins: [], skin: '', more: 0 }) }); await g.Players.connect(); const s = g.Players.cur().save; assert.equal(s.hints, 0); assert.deepEqual(plain(s.skins), []); assert.equal(s.unlocked, 2);
});
test('a login that was ended elsewhere closes here too, and loses no progress made on this phone', async () => {
  let ended = false; const ok = good(), g = phone({ reply: (u, o) => !ended ? ok(u, o) : u.includes('/token?') ? [400, { error_code: 'refresh_token_not_found' }] : [401, { code: 'PT401', message: 'session_ended' }] }); await g.Players.login('Zohar', PASS); let told = 'nothing'; g.Players.on(s => { told = s; }, () => {});
  ended = true; g.Players.keep({ stars: { 1: 3, 2: 3 }, unlocked: 3, hints: 2 }); await new Promise(r => setTimeout(r, 120)); assert.equal(g.Players.cur() || null, null, 'still logged in'); assert.equal(told, null); assert.equal(g.box.has('fruitpath.session'), false);
  const kept = JSON.parse(g.box.get('fruitpath.players')).list[0]; assert.equal(kept.save.unlocked, 3); assert.equal(kept.dirty, true, 'the phone thinks that the server has it'); ended = false; await g.Players.login('Zohar', PASS); assert.equal(g.Players.cur().save.unlocked, 3); assert.equal(g.Players.cur().save.stars[2], 3);
});
test('moving the phone\'s clock gives nothing: no level, star, coin or hint', async () => {
  const see = async clock => { const g = phone({ clock, reply: good() }); await g.Players.login('Zohar', PASS); await g.Players.connect(); const s = g.Players.cur().save; return plain({ s, coins: g.Purse.coins(s), hint: g.Purse.buyHint(s) }); }, now = await see(0), day = 864e5;
  for (const c of [day, 40 * day, 5000 * day, -day, -5000 * day]) assert.deepEqual(await see(c), now);
});
/* Anna's slow answers arrive after she logged out and Ben logged in on the same phone */
const two = held => { const row = { A: { name: 'Anna', fruit: 0, save: { stars: { 1: 3 }, unlocked: 40, hints: 9 }, mail_ok: false }, B: { name: 'Ben', fruit: 1, save: { stars: { 1: 1 }, unlocked: 2, hints: 3 }, mail_ok: false } }, login = k => ({ device: 'd'.repeat(64), access_token: 'TOKEN-' + k, refresh_token: 'RENEW-' + k, expires_in: 3600, user: { id: k } });
  const wait = answer => new Promise(ok => held.push(() => ok(answer)));
  return (u, o) => { if (u.includes('/functions/')) { const b = JSON.parse(o.body); return b.action === 'login' ? [200, login(b.name === 'Anna' ? 'A' : 'B')] : [200, {}]; } const a = /eq\.A/.test(u);
    if (u.includes('/token?')) return wait(held.kind === 'gone' ? [400, { error_code: 'refresh_token_not_found' }] : [200, login('A')]); if (o.method === 'GET') return a && held.on ? wait(held.kind === 'pull' ? [200, [row.A]] : held.kind === 'empty' ? [200, []] : [401, { code: 'PT401' }]) : [200, [row[a ? 'A' : 'B']]]; return [204]; }; };
for (const kind of ['pull', 'empty', 'refused', 'renewed', 'gone']) test(`a late answer for the last player never reaches the next one (${kind})`, async () => {
  const held = Object.assign([], { kind, on: false }), g = phone({ reply: two(held) }), nap = () => new Promise(r => setTimeout(r, 40)); await g.Players.login('Anna', PASS); let told = 0; g.Players.on(() => { told++; }, () => {});
  held.on = true; if (kind === 'renewed' || kind === 'gone') g.expire(); g.Players.connect(); await nap(); assert.ok(held.length, 'nothing was waiting'); if (kind === 'renewed' || kind === 'gone') g.expire(false);
  g.Online.logout(); await g.Players.login('Ben', PASS); held.forEach(f => f()); await nap(); const p = g.Players.cur(); assert.ok(p, 'Ben was thrown out'); assert.deepEqual([g.Online.id(), p.id, p.name, p.save.unlocked, p.save.hints], ['B', 'B', 'Ben', 2, 3]); assert.equal(JSON.parse(g.box.get('fruitpath.session')).id, 'B'); assert.equal(told, 0);
  for (const s of g.sent) if (s.method === 'PATCH') assert.doesNotMatch(s.url, /eq\.B/);
});
test('an answer that is older than the last move does not take the move back', async () => {
  const held = Object.assign([], { kind: 'pull', on: false }), g = phone({ reply: two(held) }); await g.Players.login('Anna', PASS); held.on = true; g.Players.connect(); g.Players.keep({ stars: { 1: 3, 40: 3 }, unlocked: 41, hints: 9 }); await new Promise(r => setTimeout(r, 80));
  held.forEach(f => f()); await new Promise(r => setTimeout(r, 40)); assert.equal(g.Players.cur().save.unlocked, 41); assert.equal(g.Players.cur().save.stars[40], 3);
});
test('long windows scroll on a small phone', () => { const css = read('css/game.css'); for (const w of ['worlds', 'settings', 'players', 'howto', 'pack', 'odds']) assert.match(css, new RegExp(`#${w} \\.panel[^{}]*\\{[^}]*overflow-y:auto`), w); });
(async () => { let bad = 0; for (const [n, run] of tests) try { await run(); console.log('ok   ' + n); } catch (e) { bad++; console.error('FAIL ' + n + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     ')); } console.log(`${tests.length} safety checks, ${bad} failed`); process.exit(bad ? 1 : 0); })();
