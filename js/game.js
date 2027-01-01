/* FRUIT PATH – screens, input and animation. Rules live in engine.js. */
{
const $ = id => document.getElementById(id), E = Engine, app = $('app');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const Remind = self.Reminders;                                                // in the iPhone app only
const icon = n => `<svg viewBox="0 0 48 48"><use href="#i-${n}"/></svg>`;
const artIn = (f, skin) => skin ? `img/skins/${skin}/${FRUITS[f].id}.webp` : `img/${FRUITS[f].id}.webp`, art = f => artIn(f, save.skin);   // any fruit of the alphabet, in the look the player wears
const src = art, nameOf = f => FRUITS[f].name;
const wait = s => new Promise(r => setTimeout(r, s * 1000));
/* a fruit that has no picture in a collection yet is shown as it always was */
document.addEventListener('error', e => { const m = e.target.tagName === 'IMG' && /img\/skins\/\w+\/(\w+\.webp)/.exec(e.target.src); if (m) e.target.src = 'img/' + m[1]; }, true);

/* ---------- saved progress ---------- */
const KEY = 'fruitpath.v1';
const fresh = () => ({ stars: {}, unlocked: 1, hints: START_HINTS, music: 0.5, sfx: 0.8, voice: 0.9, talk: true, mute: false, vib: true, tune: 2, paid: {}, skins: [], skin: '', more: 0 });
let save = fresh();
try { const had = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (had) { save = Object.assign(fresh(), had); if (!had.tune && save.music < 0.35) save.music = 0.5; }   // first visit since the soundtrack was replaced: make it audible once
} catch (e) { /* play without saving */ }
/* What was played on this phone without a player. It stays until a player takes it over; logging in or out never erases it. */
const guestSave = () => { try { const g = JSON.parse(localStorage.getItem(KEY)); return g && g.stars && g.unlocked >= 1 ? g : null; } catch (e) { return null; } };
const guestTaken = () => { try { localStorage.setItem(KEY + '.before', localStorage.getItem(KEY)); localStorage.removeItem(KEY); const b = boards(); if (b.guest && Players.cur()) { b[Players.cur().id] = [...(b[Players.cur().id] || []), ...b.guest.filter(g => !(b[Players.cur().id] || []).some(x => x.l === g.l))]; delete b.guest; keepBoards(b); } } catch (e) { /* storage blocked */ } };
if (Players.cur()) save = Object.assign(fresh(), Players.cur().save);        // a player's own progress; KEY holds only what was played without one
if (save.tour) Object.assign(save, save.tour); delete save.tour; delete save.toured;   // left over from a removed preview mode
save = Purse.join(save);
FRUITS.slice(0, 10).forEach((_, f) => { new Image().src = art(f); });
const store = () => { if (Players.cur()) return Players.keep(save); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage blocked */ } };
const worldOf = l => Math.floor((l - 1) / PER_WORLD);                    // level number -> world index
const firstOf = w => w * PER_WORLD + 1, lastOf = w => (w + 1) * PER_WORLD;
const worldOpen = w => save.unlocked >= firstOf(w);                      // opens only when the last level before it is done
const worldBuilt = w => w < WORLDS.length && !!WORLDS[w].road;
const starsIn = w => { let t = 0; for (let l = firstOf(w); l <= lastOf(w); l++) t += save.stars[l] || 0; return t; };
let world = Math.min(worldOf(save.unlocked), WORLDS.filter(w => w.road).length - 1);   // the world on the map now
const setMood = w => { document.documentElement.dataset.w = w; Sound.track(WORLDS[w].music); $('game').querySelector('.sky').style.backgroundImage = `url(${WORLDS[w].scene})`; };
const applySound = () => { Sound.set({ music: save.music, sfx: save.sfx, voice: save.voice, talk: save.talk, mute: save.mute }); $('muteBtn').classList.toggle('muted', save.mute); $('muteBtn').setAttribute('aria-label', save.mute ? 'Sound is off' : 'Sound is on'); };

/* ---------- vibration: the standard call, or the switch-control tick on iPhones that offer it ---------- */
$('haptic').setAttribute('switch', '');
function buzz(ms) {
  if (!save.vib) return;
  if (self.nativeBuzz) return nativeBuzz(ms);                              // inside the iPhone app
  if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* not allowed yet */ } }
  else $('haptic').parentNode.click();
}

/* ---------- screens ---------- */
let screen = 'menu';
let cameFrom = 0;                                                         // the level the player has just left: the map opens on it
function show(to, after) {
  const a = $(screen), b = $(to); if (to === screen) { after && after(); return; }
  const under = laidOut; laidOut = '';                                       // whatever happens next, the map under the start screen is used now or not at all
  if (to === 'map' && a.id === 'menu' && under && under === mapKey()) {        // it is there already: the start screen only has to fade away from it
    screen = to; idles.forEach(i => i.pause()); b.inert = false; gsap.killTweensOf([a, b]); gsap.set(b, { zIndex: 1, clearProps: 'opacity,willChange' }); gsap.set(a, { zIndex: 2, willChange: 'opacity' }); setMood(world); fetchAhead();
    gsap.fromTo(a, { opacity: 1 }, { opacity: 0, duration: 0.28, ease: 'power1.inOut', clearProps: 'opacity,willChange', onComplete() { if (screen === to) { a.hidden = true; still(false); after && after(); } } }); return;
  }
  $('map').inert = false;
  still(false); screen = to; b.hidden = false; ['menu', 'map', 'game'].forEach(i => { if ($(i) !== a && $(i) !== b) $(i).hidden = true; }); gsap.killTweensOf([a, b]);
  idles.forEach(a => to === 'menu' ? a.play() : a.pause()); if (to !== 'map') { clearTimeout(ahead); $('mapWorld').querySelectorAll('.fly').forEach(b => b.tween && b.tween.kill()); }
  if (to === 'map') { $('mapWorld').textContent = ''; cameFrom = a.id === 'game' ? L : 0; buildMap(); cameFrom = 0; }      // the old map goes first, or it would be laid out once more for nothing
  gsap.set(b, { zIndex: 2 }); gsap.set(a, { zIndex: 1 });
  /* A plain fade. Nothing is scaled, because a phone would have to draw the whole long map again for that; and what moves by itself holds still meanwhile. */
  still(true); let gone = false; const fade = () => { if (gone || screen !== to) return; gone = true;
    gsap.fromTo(b, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out', clearProps: 'opacity,willChange', onComplete() { still(false); if (screen === to) { a.hidden = true; after && after(); if (to === 'map' && hop) { const h = hop; hop = null; h(); } if (to === 'menu') later(layOut, 1.2); } } }); };
  gsap.set(b, { opacity: 0, willChange: 'opacity' }); if (to === 'map') whenDrawn().then(fade); else fade();
}
/* Holds the moving parts of the map and the board still. The animations themselves are told, not a style rule: a rule for "everything" made the phone work out the looks of the whole game anew, twice for every change of screen. */
let frozen = [];
function still(on) {
  if (!on) { frozen.forEach(a => { try { if (a.playState === 'paused') a.play(); } catch (e) { /* its part is gone */ } }); frozen = []; return; }
  for (const id of ['map', 'game']) if (!$(id).hidden && $(id).getAnimations) for (const a of $(id).getAnimations({ subtree: true })) if (a.playState === 'running' && !frozen.includes(a)) { a.pause(); frozen.push(a); }
}
/* The map behind the Play button is not only loaded but laid out and painted while the start screen covers it, so that a tap has nothing left to wait for. */
let laidOut = '';
const mapKey = () => [world, save.unlocked, save.skin, app.clientWidth, app.clientHeight, pendingHop, JSON.stringify(save.stars)].join('|'), later = (f, s) => setTimeout(f, s * 1000);
function layOut() {
  if (screen !== 'menu' || trip || pendingHop || !$('game').hidden || laidOut === mapKey()) return; const m = $('map'); m.inert = true; m.style.zIndex = 1; $('menu').style.zIndex = 2; m.hidden = false; buildMap(true); laidOut = mapKey();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (laidOut) still(true); }));
}
/* the pictures of the map that are in view, decoded; half a second at most, so that a slow connection never keeps anybody waiting */
const whenDrawn = (most = 0.5) => Promise.race([Promise.all([...$('mapWorld').querySelectorAll('img.art,.live img')].filter(onScreen).map(i => i.decode().catch(() => {}))), wait(most)]).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
function openOverlay(id) {
  const o = $(id); o.hidden = false;
  gsap.fromTo(o, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, clearProps: 'opacity,visibility' });
  const p = o.querySelector('.panel'); if (p) gsap.fromTo(p, { scale: 0.6, y: 50 }, { scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.7)', clearProps: 'transform' });
}
/* Keyboard: while a window is open, Tab goes round inside it, and no key reaches what lies behind. After it closes, Tab goes on from where the player was. */
let camefrom = null;
addEventListener('keydown', e => {
  if (!['Tab', 'Enter', ' '].includes(e.key)) return; const shown = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden', now = document.activeElement;
  const top = [...document.querySelectorAll('[role=dialog]')].filter(d => !d.hidden && shown(d)).sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0)).pop();
  if (!top) { if (e.key === 'Tab' && camefrom && (!now || now === document.body)) { const c = camefrom; camefrom = null; if (c.isConnected && shown(c)) { e.preventDefault(); c.focus(); } } return; }
  const all = [...top.querySelectorAll('button,a[href],input,[tabindex="0"]')].filter(x => !x.disabled && shown(x) && !(x.type === 'radio' && !x.checked)), inside = top.contains(now), at = all.indexOf(now); if (!all.length) { e.preventDefault(); e.stopPropagation(); return; }
  if (!inside) { if (now && now !== document.body && !now.closest('[role=dialog]')) camefrom = now; e.preventDefault(); e.stopPropagation(); return all[e.shiftKey ? all.length - 1 : 0].focus(); }
  if (e.key === 'Tab' && (e.shiftKey ? at === 0 : at === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
}, true);
const closeOverlay = id => gsap.to($(id), { autoAlpha: 0, duration: 0.18, clearProps: 'opacity,visibility', onComplete() { $(id).hidden = true; } });

/* endless motion of the start screen, up by `y` and round by `turn` and back; it rests while another screen is shown. The browser carries it out by itself, without script. */
const idles = [], idle = (el, y, turn, sec) => { const a = el.animate([{ transform: 'translateY(0) rotate(0deg)' }, { transform: `translateY(${y}px) rotate(${turn}deg)` }], { duration: sec * 1000, direction: 'alternate', iterations: Infinity, easing: 'cubic-bezier(.37,0,.63,1)' }); idles.push(a); if (screen !== 'menu') a.pause(); };

/* ---------- the start screen comes in ---------- */
/* The logo is a finished picture (tools/logo.py draws it). As letters it had to be painted anew for every frame in which it grew, and an iPhone managed about ten a second.
   What pops up here is handed to the browser as one order, so it runs evenly also while the game is still getting ready. After an update took over, nothing pops up again. */
const again = (() => { try { const a = sessionStorage.getItem('fruitpath.again'); sessionStorage.removeItem('fruitpath.again'); return !!a; } catch (e) { return false; } })();
function popIn(el, from, sec, delay, ease, turn = 0) {
  if (again || calm) return; const f = gsap.parseEase(ease), n = 36;
  el.animate(Array.from({ length: n + 1 }, (_, i) => ({ transform: `rotate(${turn}deg) scale(${(from + (1 - from) * f(i / n)).toFixed(4)})`, opacity: Math.min(1, i / 5) })), { duration: sec * 1000, delay: delay * 1000, fill: 'backwards' });
}
const logo = $('logo').firstElementChild; popIn($('logo'), 0.3, 0.8, 0, 'elastic.out(1,.6)'); if (!calm) idle(logo, -7, 0.8, 1.9);
function roundHex(cx, cy, r, k) {
  const p = [...Array(6)].map((_, i) => { const a = Math.PI / 180 * (60 * i - 90); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  let d = ''; const m = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t].map(v => v.toFixed(2)).join(' ');
  p.forEach((q, i) => { const a = p[(i + 5) % 6], b = p[(i + 1) % 6]; d += (i ? 'L' : 'M') + m(q, a, k) + 'Q' + q.map(v => v.toFixed(2)).join(' ') + ' ' + m(q, b, k); });
  return d + 'Z';
}

/* ---------- menu ---------- */
[[0, 5, 48, 25, -14], [3, 73, 45, 27, 10], [1, 71, 60, 26, 12], [6, 1, 62, 24, -8], [2, 40, 47, 20, 6], [9, 80, 1, 22, 14], [5, -4, 2, 23, -12]].forEach(([f, x, y, w, r], i) => {
  const m = document.createElement('span'), pic = new Image(); pic.src = art(f); pic.alt = ''; m.append(pic); m.style.cssText = `left:${x}%;top:${y}%;width:${w}%;max-width:150px`; $('menuFruits').append(m);      // the outer one is placed, the inner one floats
  m.style.transform = `rotate(${r}deg)`; popIn(m, 0, 0.7, 0.25 + i * 0.07, 'back.out(2)', r); if (!calm) idle(pic, -16, -r * 1.6, 1.7 + i * 0.23);
});
$('play').onclick = () => { Sound.click(); show('map'); };
$('muteBtn').onclick = () => { save.mute = !save.mute; store(); applySound(); Sound.click(); };

/* ---------- world map ---------- */
const FAMILY = ['sage', 'honey', 'coral', 'rose', 'lav'];                // node colours change every five levels
let pendingHop = 0;
/* Smooth road through the world's points, with 25 evenly spaced level spots on it. Worked out in plain numbers: asking the browser for points along
   a drawn path is slow in Safari, and this has to be ready within a frame when a world opens. */
function roadOf(w) {
  const W = WORLDS[w]; if (W.on) return W;
  const P = W.road, raw = [P[0]], far = [0], N = 28;                          // short steps along every bend, with the distance walked so far
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)], u = [0, 1].map(k => [b[k], b[k] + (c[k] - a[k]) / 6, c[k] - (e[k] - b[k]) / 6, c[k]]);
    for (let s = 1; s <= N; s++) { const t = s / N, v = 1 - t, q = u.map(z => v * v * v * z[0] + 3 * v * v * t * z[1] + 3 * v * t * t * z[2] + t * t * t * z[3]), o = raw[raw.length - 1]; far.push(far[far.length - 1] + Math.hypot(q[0] - o[0], q[1] - o[1])); raw.push(q); }
  }
  W.len = far[far.length - 1];
  W.on = l => { let lo = 0, hi = far.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= l) lo = m; else hi = m; } const f = Math.min(1, Math.max(0, (l - far[lo]) / (far[hi] - far[lo] || 1))); return { x: raw[lo][0] + (raw[hi][0] - raw[lo][0]) * f, y: raw[lo][1] + (raw[hi][1] - raw[lo][1]) * f }; };
  const M = W.pts = [], K = 1200; for (let k = 0; k <= K; k++) { const q = W.on(W.len * k / K); M.push([q.x, q.y]); }
  const near = y => { let best = 0, bd = 1e9; M.forEach((q, k) => { const g = Math.abs(q[1] - y); if (g < bd) { bd = g; best = k; } }); return best; };
  /* the same straight distance between every two neighbours, so that no two circles crowd each other in a bend */
  const k0 = near(W.from), k1 = near(W.to), gapOf = (a, b) => Math.hypot(M[a][0] - M[b][0], M[a][1] - M[b][1]);
  const walk = gap => { const at = [k0]; for (let k = k0; k <= k1 && at.length < PER_WORLD; k++) if (gapOf(k, at[at.length - 1]) >= gap) at.push(k); return at; };
  let lo = 20, hi = 600; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (walk(mid).length === PER_WORLD) lo = mid; else hi = mid; }
  W.at = walk(lo).map(k => W.len * k / K);
  W.spots = W.at.map(l => { const q = W.on(l); return [q.x, q.y]; });
  return W;
}
const onScreen = el => { const v = $('mapScroll').getBoundingClientRect(), r = el.getBoundingClientRect(); return r.bottom > v.top && r.top < v.bottom; };
/* A map is several screens long. Everything on it that moves stands still while it is out of sight, so a longer map or a new world costs nothing extra. */
let moving = null;
function watchMoving() {
  if (moving) moving.disconnect(); if (!self.IntersectionObserver) return;
  moving = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('still', !e.isIntersecting)), { root: $('mapScroll'), rootMargin: '60px 0px' });
  $('mapWorld').querySelectorAll('.live,.deco,.fall,.portal,.glint,.node.now').forEach(el => moving.observe(el));
}
/* While the player looks at a map, the pictures of the next world are fetched quietly, so that it opens at once. */
let ahead = 0, rush = null;
function fetchAhead() {
  /* the small sceneries of the rush between worlds, kept ready from the first map on */
  if (!rush) { rush = []; setTimeout(() => { const near = w => Math.abs(w - world); rush = WORLDS.map((_, w) => w).filter(worldBuilt).sort((a, b) => near(a) - near(b)).map(w => { const i = new Image(); i.src = rushArt(w); i.decode().catch(() => {}); return i; }); }, 400); }
  clearTimeout(ahead); const nx = world + 1; if (!worldBuilt(nx) || !('serviceWorker' in navigator && navigator.serviceWorker.controller)) return;
  ahead = setTimeout(() => { if (screen === 'map') [...WORLDS[nx].art, skyOf(WORLDS[nx]), ...liveFiles(nx), WORLDS[nx].scene].forEach(u => fetch(u, { priority: 'low' }).catch(() => {})); }, 5000);
}
/* The map behind the Play button: its pictures are decoded while the start screen is shown, and kept, so that the map opens at once. */
let warm = [];
/* One picture after the other with a breath in between: four big map pieces at once took the start screen's breath away. */
async function warmUp() {
  const w = world, rest = ms => new Promise(r => setTimeout(r, ms)); warm = [];
  for (const u of [...WORLDS[w].art].reverse().concat(liveFiles(w))) { if (screen !== 'menu' || world !== w) return; const i = new Image(); i.decoding = 'async'; i.src = u; warm.push(i); await i.decode().catch(() => {}); await rest(150); }
  roadOf(w); for (const W of WORLDS) { const i = new Image(); i.src = W.thumb; warm.push(i); await i.decode().catch(() => {}); }      // and the little pictures of the list of worlds
  layOut();
}
/* On the very first visit the map was fetched before there was anybody to keep it for playing offline. Once there is, it is asked for again, mostly from the browser's own store. */
const skyOf = W => W.art[0].replace('-0.', '-sky.');
function stock() { const w = world; setTimeout(async () => { for (const u of [...WORLDS[w].art, skyOf(WORLDS[w]), ...liveFiles(w), WORLDS[w].scene, ...WORLDS.map(W => W.thumb)]) await fetch(u, { priority: 'low' }).catch(() => {}); }, 3000); }
/* The parts of a map that move: sails, a balloon, a water wheel, lanterns… The phone's graphics chip moves them on its own (only transform and
   opacity change), and whatever is out of sight stands still (watchMoving). */
const liveArt = (w, name) => `img/map${w + 1}-${name}.webp`, liveFiles = w => [...WORLDS[w].live.map(p => liveArt(w, p[0])), ...WORLDS[w].falls.map((_, n) => liveArt(w, 'fall' + n))];
function liveParts(w, box) {
  const W = WORLDS[w], pic = n => `<img src="${liveArt(w, n)}" alt="" decoding="async">`;
  return W.glow.map(([x, y, s], i) => `<i class="live light" style="${box(x - s / 2, y - s / 2, s, s)};--t:${-i * 0.9}s"></i>`).join('') + W.live.map(([n, how, x, y, a, b], i) => `<div class="live ${how}" style="${box(x, y, a, b)};--t:${-i * 1.7}s${how === 'wheel' ? `;font-size:${app.clientWidth * W.zoom / 960 * 18.5}px` : ''}">${how.startsWith('swim') || how === 'hammock' ? `<div class="lane">${pic(n)}</div>` : how !== 'wheel' ? pic(n)
    /* seen from the side: two wheels, squeezed, one behind the other, and the boards between them, which stay level while they go round */
    : `<div class="rim back">${pic('wheelback')}</div><div class="rim"><div class="boards">${[...Array(8)].map((_, k) => `<i style="transform:rotate(${k * 45}deg) translateX(5.2em) rotate(${-k * 45}deg)"><b></b></i>`).join('')}</div></div><div class="rim">${pic(n)}</div>`}</div>`).join('')
    + (W.bubbles || []).map(([x, y], i) => `<div class="live bubbles" style="${box(x - 30, y - 330, 60, 330)};--t:${-i * 1.3}s">${'<i></i>'.repeat(4)}</div>`).join('')
    + (W.live.some(p => p[1] === 'wheel') ? `<div class="live splash" style="${box(230, 1050, 110, 60)}">${'<i></i>'.repeat(5)}</div>` : '');
}
/* One, two or three stars as one picture each. Three drawings under every circle, seventy-five on a map, were half of the work of opening it. */
{ const one = id => $(id).innerHTML, grad = $('g-star').outerHTML, at = [[0, 0], [47, 8.2], [94, 0]];
  document.head.append(Object.assign(document.createElement('style'), { textContent: [1, 2, 3].map(n => `.node .s${n}{background-image:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 142 57"><defs>${grad}</defs>${at.map(([x, y], j) => `<g transform="translate(${x} ${y})">${one(j < n ? 'i-star' : 'i-nostar')}</g>`).join('')}</svg>`)}")}`).join('') })); }
function buildMap(waiting) {
  const w = world, W = roadOf(w), el = $('mapWorld'), sc = $('mapScroll'), vw = app.clientWidth * W.zoom, k = vw / 960;
  const done = save.unlocked > lastOf(w), cur = Math.min(save.unlocked, lastOf(w)), ci = cur - firstOf(w), pc = (x, y) => `left:${x / 9.6}%;top:${y / W.h * 100}%`;
  setMood(w); drawCoins(); $('worldName').textContent = W.name; $('worldRange').textContent = `Levels ${firstOf(w)}–${lastOf(w)}`; $('starTotal').textContent = starsIn(w); $('starMax').textContent = '/' + PER_WORLD * 3;
  el.style.cssText = `aspect-ratio:960/${W.h};--nw:${W.node}%;--zoom:${W.zoom}`;
  const upto = W.pts.filter((_, i) => W.len * i / (W.pts.length - 1) <= W.at[ci]).map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
  let h = W.art.map((a, i) => `<img class="art" src="${a}" alt="" decoding="async" style="top:${i * 100 / W.art.length}%;--sh:${100 / W.art.length}%">`).join('') + `<svg class="trail" viewBox="0 0 960 ${W.h}"><path d="M${upto}" fill="none" stroke="#f6a9bd" stroke-opacity=".6" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/><path id="trailLine" d="M${upto}" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-dasharray="1 38"/></svg>`;
  h += liveParts(w, (x, y, a, b) => `${pc(x, y)};width:${a / 9.6}%;height:${b / W.h * 100}%`);
  h += W.falls.map(([x, y, a, b], n) => `<div class="fall" style="${pc(x, y)};width:${a / 9.6}%;height:${b / W.h * 100}%;-webkit-mask-image:url(${liveArt(w, 'fall' + n)});mask-image:url(${liveArt(w, 'fall' + n)})"></div>`).join('') + `<div class="portal" style="${pc(W.portal[0], W.portal[1])};width:${W.portal[2] / 9.6}%"></div>`;
  h += W.glints.map(([x, y], i) => `<i class="glint" style="${pc(x, y)};animation-delay:${-i * 0.37}s"></i>`).join('');
  h += W.deco.map(([f, x, y], i) => `<div class="deco" style="${pc(x, y)}"><img src="${art(f)}" alt="" style="animation-delay:${-i * 0.45}s"></div>`).join('');
  W.spots.forEach(([x, y], i) => {
    const l = firstOf(w) + i, open = l <= save.unlocked, st = save.stars[l] || 0;
    const hard = SUPER_HARD.includes(l);
    h += `<button class="node${hard ? ' hard' : ''} ${open ? FAMILY[Math.floor(i / 5)] : 'locked'}${l === cur && !done ? ' now' : ''}" data-level="${l}" style="${pc(x, y)}" aria-label="Level ${l}${hard ? ', super hard' : ''}${open ? `, ${st} of 3 stars` : ', locked'}"><div class="disc">${open ? `<span>${l}</span>` : icon('lock')}</div>${hard ? `<img class="hot" src="img/thorns.webp" alt="">` : ''}${open && st ? `<div class="st s${st}"></div>` : ''}</button>`;
  });
  const nx = WORLDS[w + 1], ready = done && worldBuilt(w + 1);
  h += `<div class="gate" style="${pc(...W.exit)}">${ready ? `<button class="btn sage" data-world="${w + 1}">${nx.name}</button>` : `<div class="sign">${nx ? nx.name : W.name}<small>${done ? nx ? 'Growing soon' : 'You did it all!' : `Finish level ${lastOf(w)}`}</small></div>`}</div>`;
  h += `<div class="gate" style="${pc(...W.entry)}">${w ? `<button class="btn lav" data-world="${w - 1}">${WORLDS[w - 1].name}</button>` : `<div class="sign">${W.name}<small>Levels ${firstOf(w)}–${lastOf(w)}</small></div>`}</div>`;
  const wing = c => `<div class="fly"><svg viewBox="0 0 40 32"><g class="w"><path d="M20 16C10-2 0 2 2 11s12 9 18 5zM20 16c-10 0-15 6-12 11s10 1 12-11zM20 16C30-2 40 2 38 11s-12 9-18 5zM20 16c10 0 15 6 12 11s-10 1-12-11z" fill="${c}" stroke="#6b5590" stroke-width="2"/></g><path d="M20 8v17" stroke="#6b5590" stroke-width="3.500" stroke-linecap="round"/></svg></div>`;
  h += (W.bubbles ? [] : ['#ffe9a0', '#ffc2dc']).map(wing).join('') + `<div id="marker"><img src="${art(LEVELS[cur - 1].cells.length - 1)}" alt=""></div>`;
  el.innerHTML = h;
  if (!calm) el.querySelectorAll('.fly').forEach((b, i) => {
    /* from flower to flower. One order per flight, which the browser carries out by itself: moved by script, these two took more of a phone's time than the whole rest of the map */
    const ww = app.clientWidth, x0 = (vw - ww) / 2, R = gsap.utils.random; let at = `translate(${x0 + ww * 0.2}px,${sc.scrollTop + sc.clientHeight * [0.3, 0.7][i]}px)`; b.style.transform = at;
    const roam = () => { const to = `translate(${x0 + R(0.05, 0.9) * ww}px,${sc.scrollTop + R(0.15, 0.85) * sc.clientHeight}px) rotate(${R(-25, 25)}deg)`, a = b.animate([{ transform: at + (at.includes('rotate') ? '' : ' rotate(0deg)') }, { transform: to }], { duration: R(2500, 4500), easing: 'cubic-bezier(.37,0,.63,1)' });
      b.style.transform = at = to; b.tween = { kill: () => { a.onfinish = null; a.cancel(); } }; a.onfinish = () => b.isConnected && screen === 'map' && roam(); }; roam();
  });
  /* The way to the next world stands at the very top, where the title and the coins would cover it: a strip of sky above the map lets it be pulled
     down below them. The way back stands at the bottom, beside the shop button and never under it. */
  const [up, down] = el.querySelectorAll('.gate'), sky = Math.max(0, Math.ceil($('map').querySelector('header').offsetHeight + 12 - W.exit[1] * k)), S = $('mapSky'), shop = $('shopBtn');
  S.style.cssText = `height:${sky + 1}px;--zoom:${W.zoom};background-image:url(${skyOf(W)})`;
  const view = app.clientWidth, side = (vw - view) / 2, mid = W.entry[0] * k - side, half = down.offsetWidth / 2;
  const row = W.h * k - (sc.clientHeight - shop.offsetTop), top = Math.min(W.entry[1] * k, row + 2), clear = shop.offsetLeft + shop.offsetWidth + 8 + half;      // where the shop button is when the map is all the way down
  down.style.top = top + 'px';
  if (top + down.offsetHeight > row - 8) { if (clear + half <= view - 4) down.style.left = Math.min(view - half - 4, Math.max(mid, clear)) + side + 'px'; else down.style.top = row - 10 - down.offsetHeight + 'px'; }
  up.style.left = Math.min(view - up.offsetWidth / 2 - 8, Math.max(up.offsetWidth / 2 + 8, W.exit[0] * k - side)) + side + 'px';
  const m = $('marker'), lift = W.node * 9.6 * 0.38, put = p => { m.style.left = p.x / 9.6 + '%'; m.style.top = (p.y - lift) / W.h * 100 + '%'; }, look = (y, at = 0.55) => { sc.scrollTop = Math.max(0, sky + y * k - sc.clientHeight * at); }, on = W.on;
  put(on(W.at[ci])); const last = cameFrom && worldOf(cameFrom) === w ? cameFrom - firstOf(w) : -1;
  if (last >= 0) look(W.spots[last][1], 0.5); else look(done && ready ? W.exit[1] + 200 : on(W.at[ci]).y);
  /* From the finished level to the next one: the marker walks over. It starts when the map has faded in. */
  hop = null; const from = pendingHop - firstOf(w), dest = from + 1;
  if (pendingHop && from >= 0 && dest < PER_WORLD && pendingHop < save.unlocked) {
    const o = { l: W.at[from] }; hopFollow = true; put(on(o.l)); look(on(o.l).y, 0.5);
    hop = () => gsap.to(o, { l: W.at[dest], duration: 0.6, ease: 'power1.inOut', onUpdate() { if (!m.isConnected) return; const q = on(o.l); put(q); if (hopFollow) look(q.y, 0.5); }, onComplete() {
      const nn = el.querySelector(`[data-level="${firstOf(w) + dest}"]`); if (!m.isConnected || !nn || screen !== 'map') return;
      Sound.pop(3); gsap.fromTo(nn, { scale: 0.7 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2,.4)', clearProps: 'scale' }); const r = local(nn); FX.sparkle(r.x, r.y, 16);
      later(() => { if (m.isConnected) put(on(W.at[ci])); }, 0.3); } });
  }
  pendingHop = 0; watchMoving(); if (!waiting) fetchAhead();
}
let hop = null;
let hopFollow = true;                                                    // the map follows the marker until the player touches it
['touchstart', 'wheel', 'pointerdown'].forEach(e => $('mapScroll').addEventListener(e, () => { hopFollow = false; }, { passive: true }));
const nudge = el => { Sound.error(); gsap.fromTo(el, { x: -6 }, { x: 0, duration: 0.5, ease: 'elastic.out(2,.25)', clearProps: 'transform' }); };
$('mapWorld').addEventListener('click', e => {
  const g = e.target.closest('[data-world]'); if (g) { Sound.click(); travel(+g.dataset.world); return; }
  const nn = e.target.closest('.node'); if (!nn) return; const l = +nn.dataset.level;
  if (l > save.unlocked) return nudge(nn.firstChild);
  Sound.click(); startLevel(l);
});
/* Moves the map to another world. A locked world is refused. */
let trip = null;
function travel(w) {
  if (!worldOpen(w) || !worldBuilt(w)) return false;
  if (screen !== 'map') { world = w; show('map'); return true; }
  if (trip) { trip.w = w; return true; }                                  // tapped again on the way: that is where it goes
  trip = { w }; const side = w > world ? 1 : -1; still(true);
  const arrive = () => { if (screen !== 'map') return Promise.resolve(); const to = trip.w; if (+$('whoosh').dataset.w !== to) dress(to); world = to; buildMap(); still(true); return whenDrawn(1.5).then(() => trip.w !== to ? arrive() : undefined); };
  whoosh(side, w, arrive).then(() => { trip = null; still(false); });
  return true;
}
/* The way between two worlds: sheets in the colours of the world ahead, the last one its own scenery, rush over the screen with some fruits in their wind, the next map is made ready behind them, and they rush on.
   Whatever a phone needs for a new map happens while everything is covered, so it is never seen to stop. */
const rushArt = w => `img/rush${w}.webp`, dress = w => { const el = $('whoosh'); el.dataset.w = w; el.querySelector('b').textContent = WORLDS[w].name; el.querySelector('i:nth-child(3)').style.backgroundImage = `url(${rushArt(w)})`; };
function whoosh(side, w, work) {
  const el = $('whoosh'), sheets = [...el.querySelectorAll('i')], word = el.querySelector('b'), crew = el.querySelector('.crew'), lines = el.querySelector('.lines'); el.hidden = false; el.dataset.side = side; dress(w);
  crew.innerHTML = [0, 5, 14, 22, 10].map((f, k) => `<img src="${art(f)}" alt="" style="left:${[8, 26, 47, 66, 82][k]}%;top:${[24, 66, 14, 74, 30][k]}%;animation-delay:${-k * 0.17}s">`).join('');
  Sound.whoosh(); buzz([14, 40, 10]); const far = 135 * side, q = { ease: 'power3.out', duration: 0.24 };
  if (calm) { gsap.set([...sheets, crew, lines], { xPercent: 0 }); gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2 }); }
  else { gsap.set(el, { opacity: 1 }); gsap.fromTo(sheets, { xPercent: far }, { xPercent: 0, stagger: 0.035, ...q }); gsap.fromTo(crew, { xPercent: far * 1.3 }, { xPercent: 0, duration: 0.34, delay: 0.03, ease: 'power3.out' }); gsap.fromTo(lines, { xPercent: far * 1.8 }, { xPercent: -far * 0.8, duration: 0.55, ease: 'power1.out' }); gsap.fromTo(word, { xPercent: 90 * side, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.26, delay: 0.06, ease: 'back.out(1.5)' }); }
  return wait(calm ? 0.22 : 0.31).then(() => Promise.all([work(), wait(0.1)])).then(() => { Sound.sparkle();
    if (calm) return gsap.to(el, { opacity: 0, duration: 0.2 }).then(() => { el.hidden = true; });
    gsap.to(word, { xPercent: -90 * side, opacity: 0, duration: 0.18, ease: 'power2.in' }); gsap.to(crew, { xPercent: -far * 1.3, duration: 0.28, ease: 'power2.in' });
    return gsap.to(sheets.slice().reverse(), { xPercent: -far, duration: 0.26, stagger: 0.03, ease: 'power2.in' }).then(() => { el.hidden = true; }); });
}
function listWorlds() {
  $('worldList').innerHTML = WORLDS.map((W, w) => {
    const open = worldOpen(w) && worldBuilt(w), soon = worldOpen(w) && !worldBuilt(w);
    return `<button class="wcard ${open ? (w === world ? 'here' : '') : 'shut'}" data-w="${w}" aria-label="${W.name}, levels ${firstOf(w)} to ${lastOf(w)}${open ? '' : ', locked'}"><div class="art" style="background-image:url(${W.thumb});background-position:${W.focus}">${open ? '' : icon('lock')}</div><div><b>${W.name}</b><span>Levels ${firstOf(w)}–${lastOf(w)}</span><span>${open ? `${icon('star')} ${starsIn(w)} of ${PER_WORLD * 3}` : soon ? 'Growing soon' : `Opens after level ${lastOf(w - 1)}`}</span></div></button>`;
  }).join('');
}
$('worldsBtn').onclick = () => { Sound.click(); listWorlds(); openOverlay('worlds'); };
$('worldList').addEventListener('click', e => {
  const c = e.target.closest('.wcard'); if (!c) return; const w = +c.dataset.w;
  if (!worldOpen(w) || !worldBuilt(w)) return nudge(c);
  Sound.click(); closeOverlay('worlds'); if (w !== world) travel(w);
});
if (!calm) { const p = document.createElement('div'); p.className = 'petals'; p.innerHTML = [...Array(9)].map((_, i) => `<i class="petal" style="left:${i * 11 - 6}%;animation-duration:${8 + i * 1.3 % 5}s;animation-delay:${-i * 2.1}s"></i>`).join(''); $('map').insertBefore(p, $('map').querySelector('header')); }

/* centre of an element, in #app coordinates */
function local(el) { const a = app.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width }; }

/* ---------- puzzle ---------- */
let L = 0, lv, adj, touch, mate = [], n, pos, history, count, combo, streak, owed, backing, seconds, busy = false, pieces, tiles, slots, W1, selected = -1, hinted = null, handTween, coachTimer;
const COACH = {
  3: 'A tile can look right and still block the path. Drag a fruit back to the tray to take it off.',
  4: 'No Apple on the board? It can start on any tile you like. Count the empty tiles before you choose a way round.',
  6: 'You can build the path in both directions.',
  8: 'Look for corner tiles. The path needs a way in and a way out.',
  12: 'A tile with only two free neighbours is a tunnel. The path must run through it.',
  20: 'Five levels to the edge of the garden.',
  25: 'The last level of Fruit Garden. Finish it to open the next world!',
  50: 'The last level of Sunset Island. Finish it to open the next world!',
  51: 'Welcome to the Frosty Orchard, where the alphabet goes on.',
  75: 'The last level of Frosty Orchard. Finish it to open the next world!',
  76: 'Welcome to the Golden Harvest.',
  100: 'Level 100, the last level of Golden Harvest. Finish it to open the next world!',
  104: 'The linked fruits are clues too. Look at them first.',
  122: 'Two pairs at once! Each colour is a pair of its own.',
  125: 'The last level of Moonlit Grove. Finish it to open the next world!',
  126: 'Welcome to the Cloud Kingdom. Here the path can jump.',
  128: 'A portal and a linked pair. Linked fruits really have to touch: a portal does not count.',
  129: 'One board now, and the portal jumps from rim to rim.',
  133: 'One gate stands between two tiles. The path cannot cross there, only jump.',
  137: 'Two linked pairs and a portal. Each colour is a pair of its own.',
  139: 'A second portal! Purple leads to purple, orange leads to orange.',
  142: 'Two portals on one board. Which one comes first?',
  150: 'Three portals and two pairs. The last level of Cloud Kingdom!',
  155: 'Two islands, three portals.',
  175: 'The last level of Coral Reef!',
};
/* Every fruit that a message names stands in it as a small picture too, right before its name and on the same line with it. */
const NAMED = new RegExp(`\\b(${FRUITS.map(f => f.name).sort((a, b) => b.length - a.length).join('|')})\\b`);
const pictured = text => text.split(NAMED).map((s, i) => {
  if (i % 2 === 0) return s; const w = document.createElement('span'), m = new Image(); w.className = 'named'; m.src = art(FRUITS.findIndex(f => f.name === s)); m.alt = ''; w.append(m, s); return w;
});
function coach(text, hold) {
  clearTimeout(coachTimer); const c = $('coach'); if (!text) { c.classList.add('off'); return; }
  c.replaceChildren(...pictured(text)); c.classList.remove('off'); gsap.fromTo(c, { scale: 0.9 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
  if (hold) coachTimer = setTimeout(() => c.classList.add('off'), hold * 1000);
}
/* ---------- unfinished boards ----------
   A level that is left half-way waits as it was: fruits, wrong turns, the hint that is showing and the last steps for Undo. Kept on this device, for
   every player apart. Restart, finishing the level or an empty board forget it; so does a level whose board has changed in an update. */
const BOARDS = 'fruitpath.boards', whose = () => Players.cur() ? Players.cur().id : 'guest';
const boards = () => { try { const b = JSON.parse(localStorage.getItem(BOARDS)); return b && typeof b === 'object' ? b : {}; } catch (e) { return {}; } };
const keepBoards = b => { try { localStorage.setItem(BOARDS, JSON.stringify(b)); } catch (e) { /* storage blocked or full */ } };
const signOf = d => JSON.stringify([d.cells, d.fixed, d.solution, ...(d.portals ? [d.portals] : [])]).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
function dropBoards(id) { const b = boards(); if (b[id]) { delete b[id]; keepBoards(b); } }
function keepBoard() {
  if (!lv || !pos) return; const all = boards(), mine = (all[whose()] || []).filter(x => x.l !== L), on = pos.filter((c, f) => c >= 0 && !lv.fixed.includes(f)).length;
  if ((on || hinted) && pos.includes(-1)) mine.push({ l: L, sign: signOf(lv), pos, wrong: count.wrong, hints: count.hints, backing, seconds, hinted, locks: [...locks], history: history.slice(-15) });
  all[whose()] = mine.slice(-60); if (!mine.length) delete all[whose()]; keepBoards(all);
}
/* A level that was made easier has clues that it did not have when this board was begun. They take their places; whatever stood there, or no longer fits beside them, goes back
   to the tray, and all other fruits, the count of wrong turns and the time stay as they were. */
function begunBefore(d) {
  const { way } = E.maps(d), old = d.fixed.filter(f => !d.more.includes(f));
  const fresh = p => { if (!Array.isArray(p) || p.length !== d.cells.length) return p; const q = p.slice();
    d.more.forEach(f => { const c = d.solution[f], on = q.indexOf(c); if (on >= 0) q[on] = -1; q[f] = c; });
    for (let f = 1; f < q.length; f++) if (q[f - 1] >= 0 && q[f] >= 0 && way[q[f]] && !way[q[f]].includes(q[f - 1])) q[d.fixed.includes(f) ? f - 1 : f] = -1;
    E.unsupported(q, d.fixed).forEach(f => { q[f] = -1; }); return q; };
  return { sign: signOf({ ...d, fixed: old }), fresh };
}
function keptBoard(l, d) {
  let k = (boards()[whose()] || []).find(x => x.l === l); if (k && d.more) { const b = begunBefore(d); if (k.sign === b.sign) k = { ...k, sign: signOf(d), pos: b.fresh(k.pos), history: (k.history || []).map(b.fresh), hinted: null }; }
  const good = p => Array.isArray(p) && p.length === d.cells.length && p.every(c => Number.isInteger(c) && c >= -1 && c < p.length) && d.fixed.every(f => p[f] === d.solution[f]) && new Set(p.filter(c => c >= 0)).size === p.filter(c => c >= 0).length;
  return k && k.sign === signOf(d) && good(k.pos) && k.pos.includes(-1) ? { ...k, history: (k.history || []).filter(good), locks: (Array.isArray(k.locks) ? k.locks : []).filter(f => k.pos[f] >= 0 && !d.fixed.includes(f)) } : null;
}
function startLevel(l) {
  const def = { portals: [], ...LEVELS[l - 1], links: E.linksOf(LEVELS[l - 1], l) }, check = E.validate(def, true);
  if (!check.ok) { console.error('Level ' + l, check.errors); return; }     // a broken board is never shown
  L = l; lv = def; n = def.cells.length; world = worldOf(l); setMood(world); ({ way: adj, touch } = E.maps(def)); mate = E.partners(n, def.links); $('levelName').textContent = 'Level ' + l; $('game').classList.toggle('hard', SUPER_HARD.includes(l)); $('blaze').hidden = true;
  Sound.hush(); unshout(); const kept = keptBoard(l, def); back = !!kept; count = { hints: kept ? kept.hints || 0 : 0, wrong: kept ? kept.wrong || 0 : 0 }; backing = !!(kept && kept.backing); seconds = kept ? kept.seconds || 0 : 0; $('game').hidden = false;
  showLock(); showBadges(); resetBoard(kept); toDeal = !kept && !calm; if (toDeal) { hideClues(); makeRoom(l); } show('game', () => { fit(); enter(); });
  fit(); comeIn();
}
/* a level comes in as one: tiles, gates, fruits and the tray together, while the screen fades in */
function comeIn() {
  if (calm) return;
  gsap.fromTo('#board', { scale: 0.82 }, { scale: 1, duration: 0.42, ease: 'back.out(1.5)', overwrite: true, clearProps: 'transform' });
  gsap.fromTo('#tray', { y: 36 }, { y: 0, duration: 0.42, ease: 'back.out(1.3)', overwrite: true, clearProps: 'transform' });
}
let back = false;                                                         // this level was left half-way and is open again
function resetBoard(kept) {
  pos = new Array(n).fill(-1); lv.fixed.forEach(f => { pos[f] = lv.solution[f]; }); if (kept) pos = kept.pos.slice(); locks = new Set(kept && lockOn() ? kept.locks : []); loose = new Set(); arm(false);
  history = kept ? kept.history : []; combo = streak = 0; owed = null; selected = -1; hinted = kept && kept.hinted || null; busy = false; linkSeen = {}; stopHand();
  const B = $('board'); B.classList.remove('dealing'); B.innerHTML = ''; laid = ''; tiles = []; pieces = [];
  const order = lv.cells.map((c, i) => i).sort((a, b) => lv.cells[a][1] - lv.cells[b][1]);
  order.forEach(i => {
    const t = document.createElement('button'); t.className = 'tile'; t.dataset.cell = i;
    t.innerHTML = HEX;
    B.append(t); tiles[i] = t;
  });
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); p.setAttribute('class', 'path'); B.append(p); B.insertAdjacentHTML('beforeend', '<div id="linksLow"></div><div id="gates"></div><div id="links"></div><div id="pads"></div>');
  for (let f = 0; f < n; f++) if (pos[f] >= 0) addPiece(f);
  $('tray').className = n > 21 ? 'seven eight' : n > 12 ? 'seven' : n > 10 ? 'six' : '';
  $('tray').innerHTML = pos.map((c, f) => `<div class="slot${mate[f] >= 0 ? ' linked' : ''}" ${mate[f] >= 0 ? `style="${kinOf(f)}"` : ''} role="button" tabindex="0" data-fruit="${f}" aria-label="${nameOf(f)}${mate[f] >= 0 ? ', linked to ' + nameOf(mate[f]) : ''}"><span class="pic"><img class="sil" src="${src(f)}" alt=""><img class="full" src="${src(f)}" alt="">${badge(f)}</span>${tag(f)}<span class="nm">${nameOf(f)}</span></div>`).join('');
  slots = [...$('tray').children]; refresh(); showHint();
}
const centre = c => { const [q, r] = lv.cells[c]; return [q + r / 2, r * 0.866]; };
/* lays the board out once for a level, and again only if the room for it has changed */
let origin = [0, 0], laid = '';
const roomNow = () => $('boardArea').clientWidth + 'x' + $('boardArea').clientHeight, fit = () => { if (laid !== roomNow()) layout(); };
function layout() {
  if (!lv || $('game').hidden) return; laid = roomNow();
  const P = lv.cells.map((_, i) => centre(i)), xs = P.map(p => p[0]), ys = P.map(p => p[1]), G = lv.portals.flat().map(gateAt),      // a gate on the rim sticks out a little
    x0 = Math.min(...xs, ...G.map(g => g[0] + 0.33)), x1 = Math.max(...xs, ...G.map(g => g[0] - 0.33)), y0 = Math.min(...ys, ...G.map(g => g[1] + 0.4)), y1 = Math.max(...ys, ...G.map(g => g[1] - 0.4));
  const A = $('boardArea'), w = x1 - x0 + 1.06, h = y1 - y0 + 1.3;
  W1 = Math.floor(Math.min((A.clientWidth - 16) / w, (A.clientHeight - 10) / h, 118)); origin = [(x0 + x1) / 2, (y0 + y1) / 2 + 0.05];
  tiles.forEach((t, i) => { t.style.cssText = `width:${W1}px;height:${W1 * 1.26}px;left:${(P[i][0] - origin[0] - 0.5) * W1}px;top:${(P[i][1] - origin[1] - 0.57) * W1}px`; });
  const s = $('board').querySelector('.path'); s.setAttribute('viewBox', '0 0 1 1'); s.style.cssText = `width:${W1}px;height:${W1}px;left:0;top:0`;
  $('gates').style.fontSize = W1 + 'px';
  pieces.forEach((p, f) => p && setPiece(f)); drawPath(); drawLinks(); drawPads();
}
function setPiece(f) { const [x, y] = centre(pos[f]), w = W1 * 0.7, p = pieces[f]; p.style.width = w + 'px'; p.style.fontSize = w * 0.3 + 'px'; p.style.left = (x - origin[0]) * W1 - w / 2 + 'px'; p.style.top = (y - origin[1] - 0.025) * W1 - w / 2 + 'px'; }
function addPiece(f) {
  const p = document.createElement('div'); p.className = 'piece' + (lv.fixed.includes(f) ? ' fixed' : ''); p.dataset.fruit = f; p.innerHTML = `<img src="${src(f)}" alt="">${badge(f)}`;
  $('board').append(p); pieces[f] = p; if (W1) setPiece(f); return p;
}
function drawPath() {
  let d = ''; for (let f = 1; f < n; f++) if (pos[f] >= 0 && pos[f - 1] >= 0) { const a = centre(pos[f - 1]), b = centre(pos[f]); at = E.portalOf(lv.portals, pos[f - 1], pos[f]), line = (p, q) => { d += `M${p[0] - origin[0]} ${p[1] - origin[1] - 0.01}L${q[0] - origin[0]} ${q[1] - origin[1] - 0.01}`; };
    if (at < 0) line(a, b); else { const [x, y] = lv.portals[at], there = x[0] === pos[f - 1]; line(a, mouth(there ? x : y)); line(mouth(there ? y : x), b); } }
  $('board').querySelector('.path').innerHTML = d ? `<path class="casing" d="${d}"/><path class="core" d="${d}"/><path class="flow" d="${d}"/>` : ''; drawPortals();
}
function refresh() {
  settle();
  tiles.forEach((t, c) => { const f = pos.indexOf(c), look = 'tile' + (f >= 0 ? ' full' : selected >= 0 ? ' pick' : '') + (lv.fixed.includes(f) ? ' fixed' : ''); if (t.className !== look) t.className = look; t.setAttribute('aria-label', (f >= 0 ? nameOf(f) + (lv.fixed.includes(f) ? ', clue' : locks.has(f) ? ', locked' : '') : 'Empty tile') + lv.portals.map((p, i) => p.some(e => e[0] === c) ? `, ${PORTS[i][2]} portal` : '').join('')); const g = t.querySelector('.ghost'); if (g) g.remove(); });
  pieces.forEach(p => p && p.classList.remove('wrong'));
  slots.forEach((s, f) => { s.classList.toggle('used', pos[f] >= 0); s.classList.toggle('sel', f === selected); s.classList.remove('hinted'); });
  $('undo').disabled = !history.length; showHints(); drawPath(); drawLinks(); drawPads(); light(); keepBoard();
}
/* Fruits that no level before had. Told once, when the player gets there for the first time. */
const newFruits = l => { const best = l > 1 ? Math.max(...LEVELS.slice(0, l - 1).map(v => v.cells.length)) : LEVELS[0].cells.length; return FRUITS.map((_, f) => f).slice(best, Math.max(best, LEVELS[l - 1].cells.length)); };
/* A lock shakes, springs open, and the fruit behind it gets its colours and flies to its place in the tray. A tap goes straight on. */
async function unlockFruits(l) {
  const o = $('opened'), [dark, bright] = o.querySelectorAll('img'), lock = o.querySelector('.lock'), bows = o.querySelectorAll('.bow'), beams = o.querySelector('.beams'), veil = o.querySelector('.veil'), text = o.querySelector('p'), spot = o.querySelector('.spot');
  let over = false; const here = () => !over && L === l && screen === 'game'; busy = true; coach(''); o.onpointerdown = e => { e.preventDefault(); over = true; };
  const pause = async s => { for (let t = performance.now() + s * 1000; here() && performance.now() < t;) await wait(0.03); };
  for (const f of newFruits(l)) {
    if (!here()) break; const all = [veil, spot, dark, bright, lock, beams, text, ...bows]; gsap.killTweensOf(all); gsap.set(all, { clearProps: 'all' });
    dark.src = bright.src = src(f); text.children[0].textContent = 'New fruit unlocked!'; text.children[1].textContent = nameOf(f);
    gsap.set([bright, beams, text], { autoAlpha: 0 }); if (o.hidden) { o.hidden = false; gsap.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.2 }); }
    gsap.fromTo(spot, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(1.8)' }); Sound.pop(1); await pause(0.4); if (!here()) break;
    if (!calm) gsap.fromTo(lock, { rotation: -9 }, { rotation: 9, duration: 0.07, repeat: 7, yoyo: true, transformOrigin: '50% 60%' }); Sound.link(); buzz([12, 40, 12, 40, 12]); await pause(0.55); if (!here()) break;
    gsap.to(bows, { y: -13, duration: 0.16, ease: 'back.out(3)' }); await pause(0.17); if (!here()) break;
    const p = local(spot); Sound.sparkle(); buzz(30); FX.sparkle(p.x, p.y, 26, '#ffe99a', 150);
    gsap.to(lock, { y: calm ? 0 : 90, rotation: calm ? 0 : 28, opacity: 0, duration: 0.4, ease: 'power2.in' }); gsap.set(bright, { autoAlpha: 1 }); gsap.set(dark, { autoAlpha: 0 }); gsap.fromTo(bright, { scale: 0.8 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2,.45)' });
    gsap.to(beams, { autoAlpha: 1, duration: 0.3 }); if (!calm) gsap.fromTo(beams, { rotation: 0 }, { rotation: 40, duration: 3, ease: 'none' }); gsap.fromTo(text, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.3, delay: 0.08, ease: 'back.out(2)' });
    await pause(1.2); if (!here()) break;
    const to = local(pos[f] >= 0 && !toDeal ? pieces[f] : slots[f].querySelector('.pic')), from = local(spot), s = to.w / from.w; gsap.to([beams, text], { autoAlpha: 0, duration: 0.15 }); if (f === newFruits(l).pop()) gsap.to(veil, { opacity: 0, duration: 0.35 });
    gsap.to(bright, calm ? { autoAlpha: 0, duration: 0.3 } : { x: to.x - from.x, y: to.y - from.y, scale: s, duration: 0.4, ease: 'power2.in' }); await pause(0.4); if (here()) { Sound.pop(3); if (!calm) FX.sparkle(to.x, to.y, 10); }
  }
  o.hidden = true; o.onpointerdown = null; if (L === l && screen === 'game') { busy = false; return true; } return false;
}
/* Every level starts empty. A sixth of a second later its clues fly in from the tray, one close behind the other, and its portals pop up on their edges.
   All places are measured and all pictures made ready before the first one moves, and every flight is one order to the browser: moved by script, frame by frame, they stuttered on a phone. */
let toDeal = false;
/* The first message of a level stands there from the start, unseen: when it showed up only after the clues, the board had to shrink for it at that very moment. */
function makeRoom(l) { clearTimeout(coachTimer); $('coach').classList.add('off'); $('coach').replaceChildren(...pictured(l > 2 ? tip(l) : 'After A comes B. The Banana goes on the glowing tile: it touches both A and C.')); }
function hideClues() { $('board').classList.add('dealing'); lv.fixed.forEach(f => { tiles[pos[f]].classList.remove('full', 'fixed'); slots[f].classList.remove('used'); }); slots.forEach(s => s.classList.remove('call')); }
async function dealClues(l) {
  toDeal = false; busy = true; const board = pieces, B = $('board'), here = () => L === l && screen === 'game' && pieces === board, from = performance.now(); coach('');
  const m = [...lv.fixed].sort((a, b) => a - b).map(f => { const i = new Image(); i.src = src(f); i.alt = ''; i.className = 'dealt'; $('fxFruit').append(i); return { f, i }; });
  const done = () => { m.forEach(o => o.i.remove()); };
  await Promise.race([Promise.all(m.map(o => o.i.decode().catch(() => {}))), wait(0.6)]); await wait(Math.max(0.02, 0.17 - (performance.now() - from) / 1000)); if (!here()) { done(); return false; }
  m.forEach(o => { o.a = local(slots[o.f].querySelector('.pic')); const b = o.b = local(pieces[o.f]), px = devicePixelRatio || 1, snap = v => Math.round((v - b.w / 2) * px) / px + b.w / 2; b.x = snap(b.x); b.y = snap(b.y); });      // to rest on whole pixels, like everything on the board
  /* One unbroken movement: off quickly, and gliding into place. The fruit of the board takes over from the flying one where that one comes to rest, so nothing is seen of it;
     the tile turns gold just before, underneath the fruit. */
  const N = 30, glide = u => 1 - (1 - u ** 1.35) ** 2.6, long = 470, gap = 110;
  const flights = m.map(({ f, i, a, b }, k) => {
    const lean = b.x > a.x ? 1 : -1, small = a.w / b.w, at = (ms, go) => setTimeout(() => { if (here()) go(); }, k * gap + ms); i.style.width = b.w + 'px';
    const path = Array.from({ length: N + 1 }, (_, j) => { const t = glide(j / N), arc = Math.sin(Math.PI * t); return { transform: `translate3d(${(a.x + (b.x - a.x) * t + lean * 40 * arc - b.w / 2).toFixed(2)}px,${(a.y + (b.y - a.y) * t - b.w / 2).toFixed(2)}px,0) rotate(${(lean * 20 * arc).toFixed(2)}deg) scale(${(small + (1 - small) * t + 0.28 * arc).toFixed(4)})` }; });
    i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: k * gap, fill: 'both' }); Sound.swish(k, k * gap / 1000); at(0, () => slots[f].classList.add('used'));
    at(long * 0.62, () => { tiles[pos[f]].classList.add('full', 'fixed'); Sound.pop(k); buzz(8); });
    return i.animate(path, { duration: long, delay: k * gap, fill: 'both' }).finished.then(() => {
      if (!here()) return; const p = pieces[f], fade = [{ opacity: 0 }, { opacity: 1 }]; p.classList.add('here'); p.animate(fade, { duration: 180, pseudoElement: '::before' }); p.querySelectorAll('.abc').forEach(e => e.animate(fade, { duration: 180 }));
      requestAnimationFrame(() => { i.style.visibility = 'hidden'; });
    }).catch(() => {});
  });
  const rings = [...B.querySelectorAll('#gates .ring')].map((r, k) => r.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.35)', opacity: 1, offset: 0.55 }, { transform: 'scale(.92)', opacity: 1, offset: 0.8 }, { transform: 'scale(1)', opacity: 1 }], { duration: 460, delay: Math.floor(k / 2) * 130, easing: 'ease-out', fill: 'both' })); if (rings.length) Sound.portal();
  await Promise.all([...flights, ...rings.map(r => r.finished.catch(() => {}))]); done(); if (!here()) return false;
  B.classList.remove('dealing'); rings.forEach(r => r.cancel()); busy = false; refresh(); [B.querySelector('.path'), $('links'), $('linksLow')].forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 })); return true;
}
async function enter() {
  if (L > 1 && !back && !drag && save.unlocked === L && !save.stars[L] && newFruits(L).length && !await unlockFruits(L)) return;
  const l = L; if (!back && SUPER_HARD.includes(L)) { blaze(); if (toDeal) { busy = true; await wait(1.5); if (L !== l || screen !== 'game') return; } }
  if (toDeal && !await dealClues(L)) return;
  if (back) { coach('Your fruits are where you left them.', 4); learn(1200); }
  else if (HOW[L]) { coach(''); setTimeout(() => { if (screen === 'game' && HOW[L] && $('howto').hidden) explain(); }, 700); } else { coach(tip(L), 9); if (lv.links.length) setTimeout(showPairs, 1500); }
}
/* a super hard level announces itself: a ring of thorns, two words, and it is gone in under two seconds */
function blaze() {
  const el = $('blaze'), [thorns, word] = el.children; el.hidden = false; gsap.killTweensOf([el, thorns, word]); Sound.blaze(); buzz([30, 50, 60]);
  gsap.timeline({ onComplete: () => { el.hidden = true; } }).fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }).fromTo(thorns, { scale: 0.3, rotation: calm ? 0 : -80 }, { scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(1.6)' }, 0)
    .fromTo(word, { scale: calm ? 1 : 2.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'power3.in' }, 0.15).to(el, { autoAlpha: 0, scale: calm ? 1 : 1.12, duration: 0.3, ease: 'power1.in' }, 1.6).set(el, { scale: 1 });
}
function tip(l) {                                                         // the first time a fruit appears, it is introduced
  const had = LEVELS[l - 2].cells.length, now = LEVELS[l - 1].cells.length, add = FRUITS.slice(had, now).map(f => f.name);
  const best = Math.max(...LEVELS.slice(0, l - 1).map(v => v.cells.length)), hi = now > best && add.length ? `New fruit${add.length > 1 ? 's' : ''}: ${add.join(' and ')}!` : '';
  const tied = E.linksOf(LEVELS[l - 1], l); return [hi, SUPER_HARD.includes(l) && 'A super hard level. Take your time!', COACH[l], tied.length && `Linked: ${tied.map(p => p.map(nameOf).join(' + ')).join(', ')}.`].filter(Boolean).join(' ');
}
/* Levels 1 and 2 teach the game. A card explains the goal, every fruit wears its first letter, and the next fruit, the fruits it has to touch
   and the tiles it may stand on light up. Level 1 shows each move with a hand; level 2 leaves the choice to the player. */
const teaching = () => L < 3, letter = f => numbersOn() ? f + 1 : nameOf(f)[0];           // what the lessons call a fruit: by its letter, or by its number where numbers are shown
const badge = f => `<b class="abc" aria-hidden="true">${nameOf(f)[0]}</b><b class="abc no" style="background:${FRUITS[f].peel}" aria-hidden="true">${f + 1}</b>`;
const HOW = [null,
  () => ({ title: 'How to play', go: 'Show me', steps: ['<b>The goal:</b> fill every tile, and make one path of fruits.', numbersOn() ? '<b>The order:</b> the path follows the numbers. Apple is <i>1</i>, Banana is <i>2</i>, Cherry is <i>3</i>…' : '<b>The order:</b> the path follows the ABC. <i>A</i>pple, <i>B</i>anana, <i>C</i>herry…', `<b>The rule:</b> each fruit must touch the ${numbersOn() ? 'number' : 'letter'} before it and the ${numbersOn() ? 'number' : 'letter'} after it.`],
    demo: [[0, 0, 0], [1, 0, 1], [2, 0, 2], [3, 0, 3], [4, 0, 4]] }),
  () => ({ title: 'Where does it go?', go: 'Let me try', steps: ['<b>Gold tiles</b> are clues. They are always right and never move.', `<b>Find the next ${numbersOn() ? 'number' : 'letter'}.</b> After <i>${letter(0)}</i> comes <i>${letter(1)}</i>, so the Banana goes on a tile that touches the Apple.`, '<b>Think ahead.</b> The path must pass through every tile. Wrong way? Drag a fruit back to the tray.'],
    demo: [[1, 0, 0, 'full fixed'], [2, 0, 1, 'aim'], [1.5, 1, -1, 'aim'], [2.5, 1, -1], [3, 0, -1]] })];
/* level 101 introduces Linked Fruits with the pair of that very level */
HOW[E.LINKS_FROM] = () => { const [a, b] = lv.links[0], A = nameOf(a), B = nameOf(b); return { title: 'Linked Fruits', go: 'Let me try',
  steps: [`<b>Same number, same colour.</b> <i>${A}</i> and <i>${B}</i> are a linked pair.`, '<b>They must touch.</b> In the end their tiles share an edge.', '<b>Place one, and tiles glow for a moment.</b> The partner may go on any of them. Pick it up to see them again.'],
  demo: [[1.7, 0, -1], [2.7, 0, -1], [2.2, 1, -1], [1.2, 1, -1]], extra: [[1.7, 0], [2.7, 0], [2.2, 1], [1.2, 1]].map(([x, y], i) => `<div class="${i ? 'mark' : 'tied'}" style="${kinOf(0, 0)};font-size:19.6cqw;left:${(x + 0.55) / 5.1 * 100}%;top:${11.2 + y * 17}cqw">${i ? markOf([b]) : `${FRAME}${around(0)}<img src="${src(a)}" alt="">${tag(a)}`}</div>`).join('') }; };
/* level 126 introduces the portals, on a small board of the card's own: nothing here says which fruits belong at the gates of the level */
HOW[E.PORTALS_FROM] = () => ({ title: 'Portals', go: 'Let me try',
  steps: ['<b>A glowing side is a gate.</b> Two gates of the same colour are one portal.', '<b>The path goes in here and comes out there.</b> So the next letter may stand on the other side.', '<b>A gate belongs to the tile it lights up.</b> Which fruits stand there is for you to find out.'],
  demo: [[0, 0, 0], [1, 0, 1], [3, 0, 2], [4, 0, 3]], extra: `<div class="ports">${gate([2.05, 0.57], 180, 0)}${gate([3.05, 0.57], 0, 0)}</div>` });
const HEX = `<svg class="hex" viewBox="0 0 100 126"><path class="side" d="${roundHex(50, 67, 55, 0.2)}"/><path class="face" d="${roundHex(50, 57, 55, 0.2)}"/><path class="well" d="${roundHex(50, 57, 43, 0.22)}"/><path class="lip" d="${roundHex(50, 57, 43, 0.22)}"/><path class="shine" d="M12 40 Q12 35 16 32.500 L34 22"/></svg>`;
function explain() {
  const h = typeof HOW[L] === 'function' ? HOW[L]() : HOW[L]; $('howTitle').textContent = h.title; $('howGo').textContent = h.go; $('howSteps').innerHTML = h.steps.map(s => `<li><span>${s}</span></li>`).join('');
  $('howDemo').style.aspectRatio = `5.1/${Math.max(...h.demo.map(d => d[1])) * 0.866 + 1.3}`;
  $('howDemo').innerHTML = h.demo.map(([x, y, f, cls = f >= 0 ? 'full' : '']) => `<div class="tile ${cls}" style="left:${(x + 0.05) / 5.1 * 100}%;--row:${y}">${HEX}${f >= 0 ? `<img src="${src(f)}" alt="">${badge(f)}` : ''}</div>`).join('') + (h.extra || '');
  openOverlay('howto'); $('howGo').focus({ preventScroll: true });
  if (!calm) gsap.from('#howDemo .tile', { scale: 0, duration: 0.4, stagger: 0.14, delay: 0.3, ease: 'back.out(2)', clearProps: 'transform' });
}
function explained() { closeOverlay('howto'); if (teaching()) learn(450); else { coach(tip(L), 9); setTimeout(showPairs, 450); } }
$('howGo').onclick = () => { Sound.click(); explained(); };
let learnTimer;
const learn = ms => { clearTimeout(learnTimer); if (teaching()) learnTimer = setTimeout(lesson, ms); };
const astray = () => pos.findIndex((c, f) => c >= 0 && c !== lv.solution[f]);
/* the fruit to explain now: the one in the player's hand, or else the first one that can join the path */
function nextFruit() { const held = drag && drag.on ? drag.f : selected; if (held >= 0) return held; if (astray() >= 0) return -1; const m = E.legalMoves(adj, pos, mate, touch).map(x => x[0]); return m.length ? Math.min(...m) : -1; }
function light() {
  document.querySelectorAll('#game .aim,#game .look,#game .next').forEach(e => e.classList.remove('aim', 'look', 'next')); if (!teaching() || busy) return;
  const f = nextFruit(); if (f < 0) return; const base = pos.slice(); base[f] = -1;
  slots[f].classList.add('next'); [f - 1, f + 1].forEach(g => { if (pieces[g] && pos[g] >= 0) pieces[g].classList.add('look'); });
  tiles.forEach((t, c) => { if (E.canPlace(adj, base, f, c, mate, touch)) t.classList.add('aim'); });
}
function lesson() {
  if (!teaching() || screen !== 'game' || busy || drag || selected >= 0 || !$('howto').hidden || !pos.includes(-1)) return;
  stopHand(); light(); const bad = astray();
  if (bad >= 0) return coach(`Careful! This way a tile stays empty. Drag the ${nameOf(bad)} back to the tray and try another tile.`);
  const f = nextFruit(); if (f < 0) return; const X = letter(f), a = f > 0 && pos[f - 1] >= 0 ? f - 1 : -1, z = f + 1 < n && pos[f + 1] >= 0 ? f + 1 : -1, many = tiles.filter(t => t.classList.contains('aim')).length;
  if (L === 1) coach(f === 1 ? `After ${letter(0)} comes ${X}. The Banana goes on the glowing tile: it touches both ${letter(0)} and ${letter(2)}.` : `Now ${X}! The ${nameOf(f)} touches both ${letter(a)} and ${letter(z)}. Last tile!`);
  else if (pos.filter(c => c < 0).length === 1) coach(`Only ${X} is left. Put it in and the path is complete!`);
  else if (many > 1) coach(`${a >= 0 ? `After ${letter(a)} comes ${X}` : `Before ${letter(z)} comes ${X}`}. ${many} tiles touch it. Pick the one that leaves no tile behind.`);
  else coach(`${a >= 0 ? `After ${letter(a)} comes ${X}` : `Before ${letter(z)} comes ${X}`}: the ${nameOf(f)}. Only one tile fits.`);
  if (L > 1) return;
  const p = local(slots[f].querySelector('.pic')), b = local(tiles[lv.solution[f]]), h = document.createElement('div'); h.className = 'hand'; h.innerHTML = icon('hand'); $('fxFruit').append(h);
  handTween = gsap.timeline({ repeat: -1, repeatDelay: 0.5 }).fromTo(h, { x: p.x - 18, y: p.y + 4, autoAlpha: 0, scale: 1.25 }, { autoAlpha: 1, scale: 1, duration: 0.35 }).to(h, { x: b.x - 18, y: b.y - 2, duration: 1.1, ease: 'power2.inOut' }).to(h, { autoAlpha: 0, scale: 1.2, duration: 0.3 }, '+=.15');
}
function stopHand() { untie(); if (handTween) handTween.kill(); handTween = null; document.querySelectorAll('.hand').forEach(h => h.remove()); }

/* ---------- Linked Fruits (level 101 and up) ----------
   Pairs of fruits that must end on tiles sharing an edge. A pair has a number and a colour of its own, and wears them everywhere: on two frames in
   the tray, around the first fruit on the board, for two seconds on every free tile beside it (with a see-through picture of the partner), and on the chain that
   closes in the end. All of it is drawn from `pos` alone, so Undo, Restart and taking fruits back need nothing special. */
/* one soft colour for every pair, and a dark one of the same family for its writing and edges. The metal of the chain is silver with a breath of it. */
const KIN = [['#f3a9c4', '#8c3560'], ['#9fdcb4', '#2c6b48'], ['#a9c8f7', '#35538f'], ['#f6d57e', '#7d5a17'], ['#cdb4f3', '#5d3f97'], ['#f7ba96', '#8a4526']], pairOf = f => lv.links.findIndex(p => p.includes(f)), hue = f => pairOf(f) % KIN.length, kin = f => KIN[hue(f)][0], kinOf = (f, i = pairOf(f)) => `--k:${KIN[i % KIN.length][0]};--d:${KIN[i % KIN.length][1]}`;
const metal = (i, part = '') => `img/chain${i}${part}.webp`;
/* a chain along points [x, y, angle], 12.5 units apart at size 1: whole links and links seen from the side, by turns */
const chainAt = (pts, size, i) => { const put = (p, part, w, h) => `<image href="${metal(i, part)}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" transform="translate(${p[0].toFixed(2)} ${p[1].toFixed(2)}) rotate(${p[2].toFixed(1)}) scale(${size})"/>`; return pts.map((p, k) => k % 2 ? '' : put(p, '-ring', 21, 14.5)).join('') + pts.map((p, k) => k % 2 ? put(p, '-bar', 20, 4.4) : '').join(''); };
/* the chain that lies around the tile of a fruit whose partner is still to come */
const HEXWAY = (() => { const P = [...Array(6)].map((_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return [50 + 49 * Math.cos(a), 57 + 49 * Math.sin(a)]; }), pts = []; for (let i = 0; i < 6; i++) { const [a, b] = [P[i], P[(i + 1) % 6]], turn = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; for (let k = 0; k < 4; k++) pts.push([a[0] + (b[0] - a[0]) * (k + 0.5) / 4, a[1] + (b[1] - a[1]) * (k + 0.5) / 4, turn]); } return pts; })();
const around = i => `<svg class="loop" viewBox="0 0 100 114">${chainAt(HEXWAY, 1.02, i)}</svg>`;
const tag = (f, done) => mate[f] >= 0 ? `<b class="tag2${done ? ' done' : ''}" style="${kinOf(f)}">${done ? icon('tick') : `<img class="two" src="${metal(hue(f))}" alt="">`}<u>${pairOf(f) + 1}</u></b>` : '';
const spotOf = (x, y) => `left:${(x - origin[0]) * W1}px;top:${(y - origin[1] - 0.02) * W1}px`;
const FRAME = `<svg viewBox="0 0 100 114"><path d="${roundHex(50, 57, 49, 0.2)}"/></svg>`;
const markOf = (fs, now) => `${FRAME}<i>${FRAME}</i><span class="n${fs.length}">${fs.map(f => `<em><img src="${src(f)}" alt="">${tag(f)}</em>`).join('')}</span>`;
/* The free tiles beside a waiting fruit are marked for two seconds when it lands (or when the level starts), and once more whenever its partner is picked up. */
const LINK_SHOW = 2000; let linkSeen = {}, linkTimer = 0;
function ageLinks() {
  clearTimeout(linkTimer); if (screen !== 'game' || !Object.values(linkSeen).some(t => t < LINK_SHOW)) return;
  linkTimer = setTimeout(() => {
    if (!busy && $('howto').hidden && !document.hidden) { let over = false;
      for (const k in linkSeen) if (linkSeen[k] < LINK_SHOW && (linkSeen[k] += 100) >= LINK_SHOW) over = true;
      if (over) { document.querySelectorAll('#linksLow .mark').forEach(m => { if (m.dataset.from.split(' ').every(k => linkSeen[k] >= LINK_SHOW)) m.classList.add('bye'); }); return setTimeout(() => { if (screen === 'game') drawLinks(); }, 380); } }
    ageLinks(); }, 100);
}
function drawLinks() {
  const box = $('links'), low = $('linksLow'); if (!box || !W1) return; const held = drag && drag.on ? drag.f : selected, marks = {}, from = {}, seen = {}; let h = '', u = '';
  slots.forEach((s, f) => { if (mate[f] < 0) return; const both = pos[f] >= 0 && pos[mate[f]] >= 0, t = s.querySelector('.tag2');
    s.classList.toggle('paired', both); s.classList.toggle('call', pos[f] < 0 && pos[mate[f]] >= 0); s.classList.toggle('kin', held >= 0 && mate[held] === f && pos[f] < 0);
    if (t.classList.contains('done') !== both) t.outerHTML = tag(f, both); });
  lv.links.forEach(([a, b], i) => {
    if (pos[a] >= 0 && pos[b] >= 0) {
      const [x, y] = centre(pos[a]), [v, w] = centre(pos[b]); h += `<div class="joint" data-pair="${i}" style="${kinOf(a)};font-size:${W1}px;${spotOf((x + v) / 2, (y + w) / 2)};rotate:${Math.atan2(w - y, v - x)}rad"><i><img src="${metal(hue(a), '-ring')}" alt=""><img src="${metal(hue(a), '-bar')}" alt=""><img src="${metal(hue(a), '-ring')}" alt=""></i></div>`;
    } else if (pos[a] >= 0 || pos[b] >= 0) {
      const f = pos[a] >= 0 ? a : b, at = `style="${kinOf(f)};font-size:${W1}px;${spotOf(...centre(pos[f]))}"`; u += `<div class="tied" ${at}>${FRAME}</div>`; h += `<div class="tied top" ${at}>${around(hue(f))}${tag(f)}</div>`;
      const rest = `${f}@${pos[f]}`, k = held === mate[f] ? rest + '+' : rest; seen[k] = linkSeen[k] || 0; if (k !== rest) seen[rest] = LINK_SHOW;
      if (seen[k] < LINK_SHOW) touch[pos[f]].forEach(c => { if (!pos.includes(c) && !(hinted && hinted.c === c)) { (marks[c] = marks[c] || []).push(mate[f]); (from[c] = from[c] || []).push(k); } });
    }
  });
  for (const c in marks) { const m = marks[c], now = m.includes(held); u += `<div class="mark${now ? ' now' : ''}" data-cell="${c}" data-from="${from[c].join(' ')}" style="${kinOf(now ? held : m[0])};font-size:${W1}px;${spotOf(...centre(+c))}">${markOf(m)}</div>`; }
  box.innerHTML = h; low.innerHTML = u; linkSeen = seen; ageLinks();
}
/* A chain is drawn for a moment from one fruit to its partner: in the tray when a level starts, and from the board to the tray when the first one is placed. */
function tie(f, a, b, delay = 0) {
  const w = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), bow = Math.min(90, Math.hypot(b.x - a.x, b.y - a.y) * 0.3), d = `M${a.x} ${a.y}Q${(a.x + b.x) / 2 + (Math.abs(b.x - a.x) < 40 ? bow : 0)} ${(a.y + b.y) / 2 - (Math.abs(b.x - a.x) < 40 ? 0 : bow)} ${b.x} ${b.y}`;
  w.setAttribute('class', 'tie'); w.setAttribute('style', kinOf(f)); w.innerHTML = `<path d="${d}"/>`; $('fxFruit').append(w);
  const p = w.firstChild, n = p.getTotalLength(), many = Math.max(3, Math.round(n / 15) | 1), step = n / (many - 1), pts = [...Array(many)].map((_, i) => { const q = p.getPointAtLength(i * step), r = p.getPointAtLength(Math.min(n, i * step + 1)), s = p.getPointAtLength(Math.max(0, i * step - 1)); return [q.x, q.y, Math.atan2(r.y - s.y, r.x - s.x) * 180 / Math.PI]; });
  w.innerHTML = chainAt(pts, step / 12.5, hue(f)); const all = [...w.children], half = Math.ceil(many / 2), order = all.map((u, i) => i < half ? i * 2 : (i - half) * 2 + 1);
  gsap.timeline({ delay, onComplete: () => w.remove() }).fromTo(all, { opacity: 0 }, { opacity: 1, duration: 0.06, delay: i => calm ? 0 : order[i] * 0.45 / many }).to(w, { opacity: 0, duration: 0.3 }, '+=0.85');
}
const untie = () => document.querySelectorAll('.tie').forEach(w => { gsap.killTweensOf([w, ...w.children]); w.remove(); });
function showPairs() {
  if (screen !== 'game' || busy || drag) return; untie();
  lv.links.forEach(([a, b], i) => { if (pos[a] >= 0 || pos[b] >= 0) return; tie(a, local(slots[a].querySelector('.pic')), local(slots[b].querySelector('.pic')), i * 0.5);
    [a, b].forEach(f => gsap.isTweening(slots[f]) || gsap.fromTo(slots[f], { scale: 1 }, { scale: 1.12, duration: 0.2, delay: i * 0.5 + (f === b ? 0.4 : 0), yoyo: true, repeat: 1, ease: 'sine.inOut', clearProps: 'transform' })); });
}
/* the second fruit of a pair has landed: the links slide together and snap, and a ring runs out from both fruits */
function chainUp(f) {
  const j = $('links').querySelector(`[data-pair="${pairOf(f)}"]`); if (!j) return; Sound.link(); buzz([10, 30, 16]);
  const knot = j.firstChild, [l, m, r] = knot.children, p = local(j);       // the outer box holds the angle, the inner one moves
  gsap.fromTo(l, { x: -W1 * 0.5, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.22, ease: 'power3.in', clearProps: 'all' }); gsap.fromTo(r, { x: W1 * 0.5, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.22, ease: 'power3.in', clearProps: 'all' });
  gsap.fromTo(m, { scale: 0 }, { scale: 1, duration: 0.3, delay: 0.2, ease: 'back.out(3)', clearProps: 'all' });
  gsap.fromTo(knot, { scale: 1.6 }, { scale: 1, duration: 0.55, delay: 0.22, ease: 'elastic.out(1.2,.4)', clearProps: 'scale', immediateRender: false });
  setTimeout(() => { if (screen !== 'game' || !$('links')) return; FX.sparkle(p.x, p.y, 18, kin(f), 80);
    [f, mate[f]].forEach(x => { if (pos[x] < 0) return; const ring = document.createElement('div'); ring.className = 'tied ring'; ring.style.cssText = `${kinOf(f)};font-size:${W1}px;${spotOf(...centre(pos[x]))}`; ring.innerHTML = FRAME; $('board').append(ring);
      gsap.fromTo(ring, { scale: 0.9, opacity: 1 }, { scale: 1.45, opacity: 0, duration: 0.55, ease: 'power2.out', onComplete: () => ring.remove() });
      gsap.fromTo(slots[x].querySelector('.tag2'), { scale: 1.7 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1.2,.4)', clearProps: 'transform' }); }); }, 210);
}

/* ---------- Portals (level 126 and up) ----------
   Two gates, each on one edge of a tile. The path may go on from the tile of one gate to the tile of the other, as if they touched.
   A gate is a glowing side of its own tile. Light falls out of it onto that tile alone, so that everybody sees which way it faces. A gate between two tiles closes that edge. Everything is drawn from `pos`, like the pairs. */
const PORTS = [['#dcb0fc', '#a86fe0', 'purple'], ['#ffc08a', '#ee9140', 'orange'], ['#9dd5fe', '#4ea6ec', 'blue']];
const heading = d => { const [q, r] = E.DIRS[d]; return [q + r / 2, r * 0.866]; }, gateAt = ([c, d]) => { const [x, y] = centre(c), [a, b] = heading(d); return [x + a / 2, y + b / 2]; }, mouth = e => { const g = gateAt(e), c = centre(e[0]); return g.map((v, k) => v + (c[k] - v) * 0.3); };      // where the path ends, just inside the gate
/* A gate is one side of its tile in another colour: it covers the rim between two corners. (x, y) is the middle of that edge, and the tile lies towards `turn` degrees. */
const gate = ([x, y], turn, i, on) => `<div class="pgate${on ? ' on' : ''}" data-port="${i}" style="left:${x.toFixed(4)}em;top:${y.toFixed(4)}em;rotate:${turn}deg"><div class="ring"><img class="halo" src="img/gate${i}-glow.webp" alt="" style="animation-delay:${-0.7 * i}s"><img class="rim" src="img/gate${i}.webp" alt=""></div></div>`;      // in tile widths. Plain pictures, because light that breathes inside an svg is painted anew sixty times a second on an iPhone
function drawPortals() {
  if (!W1 || !$('gates')) return; let h = '';
  lv.portals.forEach((p, i) => {
    const f = pos.indexOf(p[0][0]), g = pos.indexOf(p[1][0]), on = f >= 0 && g >= 0 && Math.abs(f - g) === 1;
    p.forEach(e => { const [a, b] = heading(E.opposite(e[1])); h += gate(gateAt(e).map((v, k) => v - origin[k]), Math.round(Math.atan2(b, a) * 180 / Math.PI), i, on); });
  });
  if (drawPortals.was !== h || !$('gates').firstChild) $('gates').innerHTML = drawPortals.was = h;
}
/* the path has gone through: both gates flare up */
function warp(i) {
  if (screen !== 'game' || !$('gates')) return; Sound.portal(); buzz([8, 40, 14]);
  $('gates').querySelectorAll(`[data-port="${i}"] .ring`).forEach((r, k) => { const p = local(r); gsap.fromTo(r, { scale: 1.7 }, { scale: 1, duration: 0.7, delay: k * 0.12, ease: 'elastic.out(1.2,.4)', transformOrigin: '50% 50%', clearProps: 'all' }); setTimeout(() => FX.sparkle(p.x, p.y, 14, PORTS[i][0], 70), k * 120); });
}

const snapshot = () => { history.push(pos.slice()); if (Remind) Remind.played(); };
/* Tries to put fruit f on cell c. `from` = where the dragged picture is now (app coordinates). */
function tryPlace(f, c, from) {
  const was = pos[f]; let base = pos.slice(), lost = [];
  if (was >= 0) {                                 // moving a fruit that is already on the board
    base[f] = -1;
    if (!E.canPlace(adj, base, f, c, mate, touch)) { const r = E.removeFruit(pos, held(f), f); base = r.pos; lost = r.removed.filter(x => x !== f); }
  }
  if (!E.canPlace(adj, base, f, c, mate, touch)) { illegal(f, c, base); return false; }
  snapshot(); lost.forEach(x => sendHome(x)); base[f] = c; pos = base; selected = -1; hinted = null; stopHand();
  if (pieces[f]) pieces[f].remove(); addPiece(f); refresh(); land(f, from);
  return true;
}
function land(f, from) {
  const p = pieces[f], to = local(p), img = p.firstChild, k = combo++;
  gsap.timeline()
    .fromTo(p, { x: from ? from.x - to.x : 0, y: from ? from.y - to.y : -70, scale: 1.3 }, { x: 0, y: 0, scale: 1, duration: 0.15, ease: 'power2.in', clearProps: 'transform' })
    .add(() => {
      Sound.pop(k); buzz(12); FX.juice(to.x, to.y, FRUITS[f].juice);
      gsap.fromTo(tiles[pos[f]] || p, { y: 7 }, { y: 0, duration: 0.6, ease: 'elastic.out(1.4,.35)', clearProps: 'transform' });
    })
    .fromTo(img, { scaleX: 1.28, scaleY: 0.7, transformOrigin: '50% 90%' }, { scaleX: 1, scaleY: 1, duration: 0.65, ease: 'elastic.out(1.2,.35)', clearProps: 'transform' });
  const m = mate[f], closed = m >= 0 && pos[m] >= 0; if (closed) setTimeout(() => { if (pos[f] >= 0 && pos[m] >= 0 && screen === 'game') chainUp(f); }, 190);
  if (m >= 0 && !closed) setTimeout(() => { if (pos[f] >= 0 && pos[m] < 0 && screen === 'game' && !drag && !busy) { untie(); tie(f, local(pieces[f]), local(slots[m].querySelector('.pic'))); } }, 260);
  const jump = [f - 1, f + 1].map(g => g >= 0 && g < n && pos[g] >= 0 ? E.portalOf(lv.portals, pos[f], pos[g]) : -1).find(i => i >= 0); if (jump !== undefined) setTimeout(() => warp(jump), 170);
  cheer(f);
  if (!pos.includes(-1)) win();
  else if (teaching()) learn(700);
  else if (!E.legalMoves(adj, pos, mate, touch).length) coach('No fruit fits next to the path now. Drag one back to the tray, or tap Undo.');
  else if (closed) coach(`${nameOf(f)} and ${nameOf(m)} are linked!`, 2.5);
  else if (m >= 0 && L < 104) coach(`Now the ${nameOf(m)} has to touch the ${nameOf(f)}. Keep a tile beside it free.`, 7);
  else coach('');
}
/* The spoken word also pops up, tilted, in the emptier top corner of the board. It never takes a touch, and is gone in under three seconds. */
let shoutSide = -1, shoutTimer, lastDrop = 0;
function praise(group) {
  if (!Sound.say(group, { delay: 0.3 })) return false;
  const { i } = Sound.said[Sound.said.length - 1], el = $('shout'), last = tiles[pos[lastDrop]];
  clearTimeout(shoutTimer); gsap.killTweensOf(el); el.style.visibility = 'hidden';
  el.innerHTML = VOICE.text[i].split(' ').length > 2 ? VOICE.text[i].replace(/ (?=\S+$)/, '<br>') : VOICE.text[i].replace(' ', '<br>'); el.style.color = VOICE.colors[i];
  const cover = side => { el.className = side > 0 ? 'right' : 'left'; const r = el.getBoundingClientRect(); let sum = 0;
    tiles.forEach(t => { const q = t.getBoundingClientRect(), hit = Math.max(0, Math.min(r.right, q.right) - Math.max(r.left, q.left)) * Math.max(0, Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)); sum += hit * (t === last ? 4 : 1); }); return sum; };
  const other = cover(-shoutSide), same = cover(shoutSide); shoutSide = same < other * 0.8 ? shoutSide : -shoutSide;      // swap sides unless one is clearly emptier
  el.className = shoutSide > 0 ? 'right' : 'left';
  shoutTimer = setTimeout(() => { el.style.visibility = '';
    gsap.fromTo(el, { scale: 0.2, autoAlpha: 0, rotation: shoutSide * 22, y: 14 }, { scale: 1, autoAlpha: 1, rotation: shoutSide * 11, y: 0, duration: 0.42, ease: 'back.out(2.4)' });
    gsap.to(el, { autoAlpha: 0, y: -16, scale: 0.9, duration: 0.3, ease: 'power1.in', delay: VOICE.lines[i][1] + 0.55, overwrite: false }); }, 300);
  return true;
}
function unshout() { clearTimeout(shoutTimer); gsap.killTweensOf('#shout'); $('shout').style.visibility = 'hidden'; }

/* Announcer in play. He only praises fruits that stand on their right tiles, so his voice would tell the player what is right. That is why he speaks up
   in one level out of four to six, once, and nobody knows in which. The end of a level is always celebrated.
   GUIDED levels are the exception: so hard that he is there to tell the player that it is going well, every time they are played and all the way through. */
const GUIDED = [141];
const CHEER = 'fruitpath.cheer', cheerIn = () => { try { const v = localStorage.getItem(CHEER); return v === null ? 3 : +v || 0; } catch (e) { return 1; } }, setCheer = v => { try { localStorage.setItem(CHEER, v); } catch (e) { /* storage blocked: he stays quiet */ } };
function cheer(f) {
  lastDrop = f; backing = false;
  if (pos[f] !== lv.solution[f]) { streak = 0; owed = null; return; }
  streak++; const guided = GUIDED.includes(L); if (!guided && cheerIn() > 0 || pos.filter(c => c < 0).length < 2) return;                     // the finish is about to speak for itself
  const a = lv.fixed.filter(x => x < f).pop(), b = lv.fixed.find(x => x > f);   // did this fruit close a long gap between two clues?
  if (a !== undefined && b !== undefined && b - a > 3 && pos.slice(a, b + 1).every((c, i) => c === lv.solution[a + i])) { if (praise('section')) return cheered(); }
  else if (guided) { if (streak % 3 === 2) owed = streak < 4 ? 'good' : streak < 7 ? 'great' : 'wow'; }
  else if (streak === 3) owed = 'good';
  else if (streak === 6) owed = 'great';
  else if (streak >= 10 && streak % 4 === 2) owed = 'wow';
  if (owed && praise(owed)) { owed = null; cheered(); }      // still talking? the praise waits for the next right move
}
const cheered = () => GUIDED.includes(L) || setCheer(4 + Math.floor(Math.random() * 3));       // the next time is four to six levels away
function illegal(f, c, base) {
  combo = streak = 0; owed = null; Sound.error(); buzz([25, 40, 25]);
  const t = tiles[c]; t.classList.add('bad'); setTimeout(() => t.classList.remove('bad'), 480);
  gsap.fromTo(t, { x: -5 }, { x: 0, duration: 0.45, ease: 'elastic.out(2,.22)', clearProps: 'transform' });
  const near = [f - 1, f + 1].filter(g => g >= 0 && g < n), on = near.filter(g => base[g] >= 0);
  const m = mate[f], apart = m >= 0 && base[m] >= 0 && E.canPlace(adj, base, f, c);          // fine for the alphabet, but not for the chain
  const walled = lv.portals.length && on.some(g => !adj[c].includes(base[g]) && E.neighbours(lv.cells)[c].includes(base[g]));
  coach(base.includes(c) ? 'That tile is taken.' : apart ? `${nameOf(f)} is linked to ${nameOf(m)}. They have to touch${adj[c].includes(base[m]) ? ', and a portal is not enough' : ''}.` : walled ? 'The path cannot cross where a portal stands. It has to go through.' : on.length ? `${nameOf(f)} has to touch ${on.map(nameOf).join(' and ')}${lv.portals.length ? ', or reach it through a portal' : ''}.` : `${nameOf(f)} has to wait for ${near.map(nameOf).join(' or ')}.`, 3.5);
}
/* a placed fruit flies back to its tray place */
function sendHome(f, from) {
  const p = pieces[f]; if (!p) return; const a = from || local(p), s = local(slots[f].querySelector('.pic')), full = slots[f].querySelector('.full'); p.remove(); pieces[f] = null; fly(f, a, s, full);
}
function fly(f, a, b, reveal) {
  const m = new Image(); m.src = src(f); m.alt = ''; $('fxFruit').append(m); reveal.style.opacity = 0; const w = b.w * 0.96; m.style.width = w + 'px';
  gsap.fromTo(m, { x: a.x - w / 2, y: a.y - w / 2, scale: a.w / w }, { x: b.x - w / 2, y: b.y - w / 2, scale: 1, duration: 0.32, ease: 'power2.inOut', onComplete() { m.remove(); reveal.style.opacity = ''; gsap.fromTo(reveal, { scale: 1.2 }, { scale: 1, duration: 0.4, ease: 'elastic.out(1,.4)', clearProps: 'scale' }); } });
}
/* A wrong turn counts once, when fruits that stood on wrong tiles are taken back. Taking a long wrong path apart fruit by fruit is still one,
   and neither a refused move nor taking back a fruit that was right costs anything. */
function wrongTurn(gone) { if (!backing && gone.some(f => pos[f] !== lv.solution[f])) { count.wrong++; backing = true; } }
/* takes fruit f off the board, together with every fruit that depended on it */
function takeBack(f, from) {
  if (lv.fixed.includes(f)) return coach(`${nameOf(f)} is a clue and stays where it is.`, 3); if (locks.has(f)) return toggleLock(f); const r = E.removeFruit(pos, held(f), f); if (!r.removed.length) return;
  snapshot(); wrongTurn(r.removed); combo = streak = 0; owed = null; hinted = null; r.removed.forEach((x, i) => sendHome(x, i ? null : from)); pos = r.pos; refresh(); Sound.undo();
  if (r.removed.length > 1) coach(`${r.removed.slice(1).map(nameOf).join(', ')} lost the link to the path and went back too.`, 4); else coach('');
  learn(r.removed.length > 1 ? 3600 : 600);
}
$('undo').onclick = () => {
  if (busy || drag || !history.length) return; let to = keepLocked(history.pop()); while (String(to) === String(pos) && history.length) to = keepLocked(history.pop()); wrongTurn(pos.map((c, f) => c >= 0 && to[f] !== c ? f : -1).filter(f => f >= 0)); combo = streak = 0; owed = null; selected = -1; hinted = null;
  for (let f = 0; f < n; f++) if (pos[f] !== to[f] && pos[f] >= 0) sendHome(f);
  const again = []; for (let f = 0; f < n; f++) if (pos[f] !== to[f] && to[f] >= 0) again.push(f);
  pos = to; again.forEach(f => { const p = addPiece(f); gsap.from(p, { scale: 0, duration: 0.4, ease: 'back.out(2)', clearProps: 'transform' }); });
  if (!pos.some((c, f) => c >= 0 && !lv.fixed.includes(f))) { count = { hints: 0, wrong: 0 }; backing = back = false; seconds = 0; }      // undone down to the clues: a clean start, exactly like Restart
  refresh(); Sound.undo(); coach(''); learn(600);
};
$('restart').onclick = () => {
  if (busy || drag) return; if (locks.size) return restartLocked(); const any = history.length; Sound.undo(); count = { hints: 0, wrong: 0 }; backing = false; seconds = 0; back = false; coach(''); resetBoard();      // a clean start: three stars are possible again
  layout();
  gsap.from(pieces.filter(Boolean), { scale: 0, duration: 0.45, stagger: 0.05, ease: 'back.out(2)', clearProps: 'transform' }); learn(500);
  if (any && lockOn() && !teaching() && !told) { told = true; coach('Sure of a fruit? Drag the lock onto it, and Restart will leave it in its place.', 6); }
};
/* ---------- The lock ----------
   A lock holds a fruit where the player put it. It says nothing about whether that is right. It holds on to its tile like a clue does, and Restart
   and Undo leave it alone. Dragging a locked fruit takes the lock off, and the next drag moves the fruit. A Restart with a lock on the board is no new start: wrong turns, hints and time go on
   as they were, so the stars are worth exactly the same before and after it. */
let locks = new Set(), loose = new Set(), armed = false, key = null, told = false;
const PAD = '<svg class="pad" aria-hidden="true"><use href="#i-padlock"/></svg>', held = but => [...lv.fixed, ...locks, ...loose].filter(f => f !== but);
/* the locks lie over everything else on the board, so that no chain or number covers one */
function drawPads() { if ($('pads') && W1) $('pads').innerHTML = [...locks].map(f => PAD.replace('<svg ', `<svg data-fruit="${f}" style="font-size:${W1}px;${spotOf(...centre(pos[f]))}" `)).join(''); }
/* The lock is an extra: it is in the tools only for those who switch it on in the settings of their phone. Switched off, it lets go of every fruit, and each stays where it is. */
const LOCKING = 'fruitpath.lock', lockOn = () => { try { return localStorage.getItem(LOCKING) === '1'; } catch (e) { return false; } };
/* For anyone who finds the alphabet hard: every fruit wears its place in the order (A is 1, B is 2…), in all levels. Like the lock, a setting of this device. The numbers are always there and css shows them, so the switch works in the middle of a level too. */
const NUMBERS = 'fruitpath.letters', numbersOn = () => { try { return localStorage.getItem(NUMBERS) === '1'; } catch (e) { return false; } };
function showBadges() { app.classList.toggle('letters', teaching() && !numbersOn()); app.classList.toggle('numbers', numbersOn()); }
$('numOn').onchange = e => { try { localStorage.setItem(NUMBERS, e.target.checked ? '1' : '0'); } catch (x) { /* storage blocked */ } e.target.checked = numbersOn(); Sound.click(); showBadges(); if (screen === 'game') learn(300); };
function showLock() { const on = lockOn() && !teaching(); $('lock').hidden = !on; $('lock').parentNode.classList.toggle('four', on); }
$('lockOn').onchange = e => { try { localStorage.setItem(LOCKING, e.target.checked ? '1' : '0'); } catch (x) { /* storage blocked */ } e.target.checked = lockOn(); Sound.click(); showLock(); if (!lockOn() && lv && pos) { arm(false); locks.forEach(f => loose.add(f)); locks.clear(); if (screen === 'game' && !busy) refresh(); } };
function arm(on) { armed = on; $('lock').classList.toggle('on', on); $('lock').setAttribute('aria-pressed', on); }
/* Once its lock is open, a fruit that no path joins to a clue (after a Restart) still stays where it is until the player moves it. `loose` holds one fruit of every such run. */
function settle() { const was = [...loose].filter(f => pos[f] >= 0); loose = new Set(); for (let u; (u = E.unsupported(pos, held())).length;) loose.add(was.find(f => u.includes(f)) ?? u[0]); }
function toggleLock(f) {
  if (f < 0 || pos[f] < 0) return false; if (lv.fixed.includes(f)) { gsap.fromTo(pieces[f], { rotation: -8 }, { rotation: 0, duration: 0.5, ease: 'elastic.out(2,.25)', clearProps: 'transform' }); coach('Fruits on gold tiles are clues. They always stay.', 3); return false; }
  const on = !locks.has(f), p = pieces[f]; stopHand(); arm(false);
  if (on) { locks.add(f); refresh(); Sound.link(); buzz([10, 30, 16]); const q = local(p); FX.sparkle(q.x, q.y, 12, '#ffd257', 60); gsap.fromTo($('pads').querySelector(`[data-fruit="${f}"]`), { scale: 1.9, y: -10 }, { scale: 1, y: 0, duration: 0.45, ease: 'back.out(2.4)', transformOrigin: '50% 50%', clearProps: 'transform' }); coach(`${nameOf(f)} is locked. Restart will leave it here.`, 3.5); return true; }
  else { const q = local($('pads').querySelector(`[data-fruit="${f}"]`)); locks.delete(f); loose.add(f); Sound.undo(); buzz(8); $('fxFruit').insertAdjacentHTML('beforeend', PAD); const g = $('fxFruit').lastChild;
    gsap.fromTo(g, { x: q.x - 27, y: q.y - 27, scale: q.w / 54, rotation: 0 }, { y: q.y + 34, rotation: 35, scale: q.w / 54 * 1.15, opacity: 0, duration: calm ? 0.01 : 0.5, ease: 'power1.in', onComplete: () => g.remove() }); coach(`${nameOf(f)} is free. Now you can drag it.`, 3); }
  refresh(); return true;
}
/* an earlier board, with the locked fruits where they are now; whatever no longer goes together with them stays in the tray */
function keepLocked(to) {
  const p = new Array(n).fill(-1); [...lv.fixed, ...locks].forEach(f => { p[f] = pos[f]; });
  to.forEach((c, f) => { if (c >= 0 && p[f] < 0 && !p.includes(c) && [f - 1, f + 1].every(g => g < 0 || g >= n || p[g] < 0 || adj[c].includes(p[g])) && (mate[f] < 0 || p[mate[f]] < 0 || touch[c].includes(p[mate[f]]))) p[f] = c; });
  return p;
}
function restartLocked() {
  Sound.undo(); stopHand(); arm(false); for (let f = 0; f < n; f++) if (pos[f] >= 0 && !lv.fixed.includes(f) && !locks.has(f)) { sendHome(f); pos[f] = -1; }
  history = []; combo = streak = 0; owed = null; selected = -1; hinted = null; refresh(); coach('Locked fruits stay, and your stars count on. For a clean start, open the locks first.', 5);
}
/* the lock is dragged like a fruit; a tap picks it up too, and the next fruit that is tapped gets it */
$('lock').addEventListener('pointerdown', e => {
  if (busy || drag || key || e.button > 0) return; const a = app.getBoundingClientRect(); try { $('lock').setPointerCapture(e.pointerId); } catch (x) { /* no such pointer */ }
  key = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ax: a.left, ay: a.top, lift: e.pointerType === 'mouse' ? 0 : 38, on: false, over: -1 };
});
const keyAt = (x, y) => { const c = cellAt(x, y), f = c < 0 ? -1 : pos.indexOf(c); return f; };
$('lock').addEventListener('pointermove', e => {
  if (!key || e.pointerId !== key.id) return;
  if (!key.on) { if (Math.hypot(e.clientX - key.x0, e.clientY - key.y0) < 7) return; key.on = true; selected = -1; arm(false); stopHand(); refresh(); $('fxFruit').insertAdjacentHTML('beforeend', PAD); key.g = $('fxFruit').lastChild; $('lock').classList.add('away'); gsap.fromTo(key.g, { scale: 0.6 }, { scale: 1.1, duration: 0.2, ease: 'back.out(3)' }); Sound.pick(); buzz(6); }
  key.x = e.clientX - key.ax; key.y = e.clientY - key.ay - key.lift; gsap.set(key.g, { x: key.x - 27, y: key.y - 27 });
  const f = keyAt(key.x, key.y); if (f !== key.over) { tiles.forEach(t => t.classList.remove('keep')); if (f >= 0 && !lv.fixed.includes(f)) tiles[pos[f]].classList.add('keep'); key.over = f; }
});
function dropKey(e, cancelled) {
  if (!key || e.pointerId !== key.id) return; const k = key; key = null;
  if (!k.on) { if (cancelled) return; Sound.click(); arm(!armed); selected = -1; refresh(); coach(armed ? (pos.some((c, f) => c >= 0 && !lv.fixed.includes(f)) ? 'Now tap a fruit you are sure of. Restart will leave it in its place.' : 'Place a fruit first. Then drag the lock onto it, and Restart will leave it there.') : '', 5); return; }
  tiles.forEach(t => t.classList.remove('keep')); $('lock').classList.remove('away'); const f = k.over >= 0 ? k.over : keyAt(k.x, k.y + k.lift);
  if (!cancelled && !busy && toggleLock(f)) { gsap.killTweensOf(k.g); k.g.remove(); return; }
  const h = local($('lock')); gsap.to(k.g, { x: h.x - 27, y: h.y - 27, scale: 0.6, duration: 0.25, ease: 'power2.inOut', onComplete: () => k.g.remove() });
}
$('lock').addEventListener('pointerup', e => dropKey(e)); $('lock').addEventListener('pointercancel', e => dropKey(e, true));
$('lock').addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (busy) return; Sound.click(); arm(!armed); coach(armed ? 'Now choose a fruit on the board.' : '', 4); });
/* the hint that was paid for, drawn on the board: also when a level that was left is opened again */
function showHint() {
  if (!hinted) return; if (hinted.wrong !== undefined) { const p = pieces[hinted.wrong]; if (p) p.classList.add('wrong'); return; }
  const t = tiles[hinted.c]; if (!t || !slots[hinted.f]) return; t.classList.add('hinted'); t.insertAdjacentHTML('beforeend', `<img class="ghost" src="${src(hinted.f)}" alt="">`); slots[hinted.f].classList.add('hinted');
}
function showHints() { $('hintLeft').textContent = save.hints; $('hint').classList.toggle('empty', !save.hints); $('hint').setAttribute('aria-label', `Hint, ${save.hints} left`); }
/* Hint: uses one of the player's saved hints. Tapping again while the same hint is still on the board is free.
   It points at a fruit that blocks the path, or else shows one correct next tile. */
$('hint').onclick = () => {
  if (busy || drag) return;
  if (!hinted && save.hints < 1) { nudge($('hint')); coach('No hints left. Buy one in the Fruit Shop.', 4); openShop(); return; }
  stopHand();
  if (!hinted) {
    const S = lv.solution, wrong = pos.map((c, f) => f).filter(f => pos[f] >= 0 && pos[f] !== S[f]);
    if (wrong.length) hinted = { wrong: wrong.find(f => [f - 1, f + 1].some(g => g >= 0 && g < n && pos[g] === S[g])) ?? wrong[0] };
    else { const m = E.legalMoves(adj, pos, mate, touch).filter(([f, c]) => S[f] === c); m.sort((a, b) => E.legalMoves(adj, pos, mate, touch).filter(x => x[0] === a[0]).length - E.legalMoves(adj, pos, mate, touch).filter(x => x[0] === b[0]).length); hinted = { f: m[0][0], c: m[0][1] }; }
    count.hints++; save.hints--; store(); gsap.fromTo('#hintLeft', { scale: 1.7 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1.2,.4)', clearProps: 'transform' });
  }
  Sound.hint(); refresh(); showHint();
  if (hinted.wrong !== undefined) { coach(`${nameOf(hinted.wrong)} blocks the path here. ${locks.has(hinted.wrong) ? 'Drag it once to open its lock, then drag' : 'Drag'} it back to the tray.`); }
  else { const p = local(tiles[hinted.c]); FX.sparkle(p.x, p.y, 12); coach(`${nameOf(hinted.f)} fits on the glowing tile.`); }
};
setInterval(() => { if (screen === 'game' && !busy && $('settings').hidden && !document.hidden) seconds++; }, 1000);

/* ---------- drag and drop, plus tap-to-select ---------- */
let drag = null;
function cellAt(x, y) {
  if (!drag || !drag.box) { const b = $('board').getBoundingClientRect(), a = app.getBoundingClientRect(), o = [a.left - b.left, a.top - b.top]; if (drag) drag.box = o; else cellAt.box = o; }
  const [ox, oy] = drag ? drag.box : cellAt.box; let best = -1, bd = 0.6;
  lv.cells.forEach((_, i) => { const [cx, cy] = centre(i), d = Math.hypot((x + ox) / W1 - (cx - origin[0]), (y + oy) / W1 - (cy - origin[1])); if (d < bd) { bd = d; best = i; } });
  return best;
}
$('game').addEventListener('pointerdown', e => {
  if (busy || drag || key || e.button > 0) return;
  const s = e.target.closest('.slot'), p = e.target.closest('.piece'), t = e.target.closest('.tile'); let f = -1, board = false;
  if (s && !s.classList.contains('used')) f = +s.dataset.fruit; else if (p) { f = +p.dataset.fruit; board = true; } else if (!t) return;
  const a = app.getBoundingClientRect();
  drag = { id: e.pointerId, f, board, tile: t ? +t.dataset.cell : -1, x0: e.clientX, y0: e.clientY, ax: a.left, ay: a.top, lift: e.pointerType === 'mouse' ? 0 : 38, on: false, over: -1, locked: board && lv.fixed.includes(f) };
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < 7 || drag.f < 0) return;
    if (drag.locked) { gsap.fromTo(pieces[drag.f], { rotation: -8 }, { rotation: 0, duration: 0.5, ease: 'elastic.out(2,.25)' }); coach('Fruits on gold tiles are clues. They stay in place.', 3); drag = null; return; }
    if (drag.board && locks.has(drag.f)) { const f = drag.f; drag = null; toggleLock(f); return; }      // the first drag only takes the lock off
    drag.on = true; stopHand(); untie(); selected = -1; refresh();
    const el = drag.board ? pieces[drag.f] : slots[drag.f].querySelector('.full'), r = local(el), w = W1 * 0.82; drag.el = el; el.style.visibility = 'hidden';
    const g = new Image(); g.src = src(drag.f); g.alt = ''; g.style.width = w + 'px'; $('fxFruit').append(g); drag.g = g; drag.w = w;
    gsap.set(g, { x: r.x - w / 2, y: r.y - w / 2, scale: r.w / w }); gsap.to(g, { scale: 1.12, duration: 0.2, ease: 'back.out(3)' });
    drag.qx = gsap.quickTo(g, 'x', { duration: 0.07, ease: 'power2.out' }); drag.qy = gsap.quickTo(g, 'y', { duration: 0.07, ease: 'power2.out' }); drag.qr = gsap.quickTo(g, 'rotation', { duration: 0.25 });
    Sound.pick(); buzz(6);
  }
  drag.x = e.clientX - drag.ax; drag.y = e.clientY - drag.ay - drag.lift;
  drag.qx(drag.x - drag.w / 2); drag.qy(drag.y - drag.w / 2); drag.qr(Math.max(-16, Math.min(16, (e.movementX || 0) * 1.6)));
  const c = cellAt(drag.x, drag.y); if (c !== drag.over) { if (drag.over >= 0) tiles[drag.over].classList.remove('over'); if (c >= 0 && (pos.indexOf(c) < 0 || pos[drag.f] === c)) tiles[c].classList.add('over'); drag.over = c; }
});
function endDrag(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.on && lv.links.length) drawLinks();
  if (!d.on) { if (!cancelled) tap(d); return; }
  if (d.over >= 0) tiles[d.over].classList.remove('over');
  gsap.killTweensOf(d.g); d.g.remove(); d.el.style.visibility = '';
  const at = { x: d.x, y: d.y, w: d.w }; let c = d.over; if (c < 0) c = cellAt(d.x, d.y + d.lift);
  const home = () => { if (d.board) { const p = pieces[d.f], r = local(p); gsap.from(p, { x: at.x - r.x, y: at.y - r.y, duration: 0.3, ease: 'power2.out', clearProps: 'transform' }); } else { const pic = slots[d.f].querySelector('.pic'); fly(d.f, at, local(pic), d.el); } };
  if (cancelled) { home(); learn(500); return; }
  if (c >= 0) { if (pos[d.f] === c) { home(); learn(500); } else if (!tryPlace(d.f, c, at)) { home(); learn(3600); } return; }
  if (d.board) takeBack(d.f, at); else { home(); learn(500); }
}
addEventListener('pointerup', e => endDrag(e)); addEventListener('pointercancel', e => endDrag(e, true));
function tap(d) {
  if (armed) { const f = d.board ? d.f : d.tile >= 0 ? pos.indexOf(d.tile) : -1; if (f >= 0) { toggleLock(f); return; } arm(false); }
  if (d.f >= 0 && !d.board) { selected = selected === d.f ? -1 : d.f; Sound.pick(); refresh(); if (selected >= 0) coach(`${nameOf(d.f)}: now tap a tile.`, 4); }
  else if (d.board) { gsap.fromTo(pieces[d.f].firstChild, { scale: 1.25 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.4)' }); Sound.pick(); coach(nameOf(d.f), 2); }
  else if (d.tile >= 0 && selected >= 0) tryPlace(selected, d.tile, null);
}
$('game').addEventListener('keydown', e => {      // keyboard: Enter picks and places, Backspace takes back
  const s = e.target.closest('.slot'), t = e.target.closest('.tile'); if (busy || !(s || t)) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (s && !s.classList.contains('used')) tap({ f: +s.dataset.fruit, tile: -1 }); else if (t) tap({ f: -1, tile: +t.dataset.cell }); }
  if (t && (e.key === 'Backspace' || e.key === 'Delete')) { const f = pos.indexOf(+t.dataset.cell); if (f >= 0) takeBack(f); }
});
/* Not on the whole document: a scroll of the map would have to wait for this script at every step. The map and the shop keep to their css (touch-action). */
document.querySelectorAll('#menu,#game,.overlay').forEach(s => s.addEventListener('touchmove', e => { if (!e.target.closest('#pack .panel,#players .panel,#howto .panel,#worlds .panel,#settings .panel,#odds .panel,input')) e.preventDefault(); }, { passive: false }));
/* The page never grows. Safari does not always keep to the rules in the page's head and in the css: the second of two quick taps, and two fingers, are kept from it here.
   A tap that is kept from Safari would press nothing, so what lies under it is pressed from here. */
{
  let last = 0, x = 0, y = 0;
  document.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true, capture: true });
  document.addEventListener('touchend', e => {
    const t = e.changedTouches[0], quick = e.timeStamp - last < 450, still = Math.hypot(t.clientX - x, t.clientY - y) < 12; last = still ? e.timeStamp : 0;
    if (!quick || !still || !e.cancelable || e.target.closest('input,textarea,.shareRow')) return;
    e.preventDefault(); const b = e.target.closest('button,a,label,[role=button]'); if (b) b.click();
  }, { passive: false, capture: true });
  ['gesturestart', 'gesturechange', 'dblclick'].forEach(k => document.addEventListener(k, e => e.preventDefault(), { passive: false }));
}
document.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- winning ---------- */
let earned = 0;
async function win() {
  busy = true; coach(''); $('pads').innerHTML = ''; setCheer(Math.max(0, cheerIn() - 1)); const level = L; earned = E.stars({ ...count, seconds, tiles: n });
  const best = Purse.best(save, level), before = Purse.coins(save); save.stars[level] = Math.max(save.stars[level] || 0, earned); save.paid[level] = Math.max(best, earned);   // only stars above the best ever pay
  const gain = Purse.coins(save) - before, first = save.unlocked === level; if (first) save.unlocked = level + 1; store(); pendingHop = level;
  /* the first two levels take their time: letter after letter grows with its fruit, so that the player sees what the order was */
  const slow = [0, 0.8, 0.68][level] || 0, pace = slow ? 1.9 * slow : 1; await wait(slow ? 0.6 * slow : 0.25); const step = slow ? 0.62 * slow : Math.min(0.104, 1.03 / n);                         // the fruits light up along the path in a second at most, however long it is
  for (let f = 0; f < n; f++) {
    if (!busy || L !== level || screen !== 'game') return;
    const p = local(pieces[f]); Sound.glow(f); FX.sparkle(p.x, p.y, 8, '#fff7b0', 50);
    gsap.timeline().to(pieces[f], { y: -W1 * 0.24, scale: 1.24, duration: slow ? 0.24 * slow : 0.15, ease: 'power2.out' }).to(pieces[f], { y: 0, scale: 1, duration: slow ? 0.6 * slow : 0.5, ease: 'bounce.out' });
    if (slow) { coach(pos.slice(0, f + 1).map((_, i) => letter(i)).join(' → ')); pieces[f].style.zIndex = 5; gsap.timeline().to(pieces[f].querySelectorAll('.abc'), { scale: 2, duration: 0.24 * slow, ease: 'back.out(2.5)' }).to(pieces[f].querySelectorAll('.abc'), { scale: 1.35, duration: 0.45 * slow, ease: 'power2.inOut' }, '+=' + 0.2 * slow); }
    await wait(step);
  }
  await wait(slow ? 1.1 * slow : 0.2); if (!busy || L !== level || screen !== 'game') return;
  Sound.win(); Sound.say('done' + earned, { delay: 0.5, must: true });       // right away, so that a quick tap on Next level never skips him
  FX.confetti(level % PER_WORLD ? 80 : 140); buzz([20, 50, 20, 50, 40]);
  $('winTitle').textContent = SUPER_HARD.includes(level) ? 'Super hard? Done!' : ['', 'Path complete!', 'Lovely path!', 'Perfect path!'][earned];
  $('winText').textContent = earned === 3 ? `Level ${level} finished with all three stars.` : earned === 2 ? 'Fewer wrong turns will earn the third star.' : 'You made it through. Replay any time for more stars.';
  $('winCoins').className = gain ? 'gain' : 'none'; $('winCoins').innerHTML = gain ? `${icon('coin')}<b>+${gain}</b>` : best === 3 ? 'All 300 coins of this level are yours already.' : `Beat your best of ${best} ${best === 1 ? 'star' : 'stars'} for more coins.`; $('winCoins').style.visibility = gain ? 'hidden' : '';
  $('winStars').innerHTML = [0, 1, 2].map(() => `<div>${icon('nostar')}</div>`).join('');
  $('winRow').innerHTML = pos.map((c, f) => `<img src="${src(f)}" alt="" style="width:${Math.min(16, 118 / n)}%;animation-delay:${(f * 0.09).toFixed(2)}s">`).join('');
  const more = level % PER_WORLD !== 0; $('continue').textContent = more ? `Next level ${level + 1}` : 'Continue'; $('toWorld').hidden = !more;      // the end of a world is celebrated first
  openOverlay('done'); $('continue').focus({ preventScroll: true });
  await wait(0.26 * pace);
  for (let i = 0; i < earned; i++) {
    if ($('done').hidden) return; const box = $('winStars').children[i]; if (!box) return; box.insertAdjacentHTML('beforeend', icon('star')); const s = box.lastChild;
    gsap.fromTo(s, { scale: 3.2, rotation: -120, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.29 * pace, ease: 'power2.in' }); await wait(0.28 * pace);
    Sound.star(i); buzz(18); const p = local(box); FX.sparkle(p.x, p.y, 14, '#fff27a', 90); gsap.fromTo(box, { scale: 1.25 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.4)' });
  }
  if (gain && !$('done').hidden) {
    const w = $('winCoins'), n = w.querySelector('b'), o = { v: 0 }; w.style.visibility = ''; gsap.fromTo(w, { scale: 0.3 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)', clearProps: 'transform' });
    for (let i = 0; i < gain / COINS_PER_STAR; i++) setTimeout(() => Sound.coin(i), i * 130); gsap.to(o, { v: gain, duration: 0.55, ease: 'power1.out', onUpdate() { n.textContent = '+' + Math.round(o.v); } }); const p = local(w.firstChild); FX.sparkle(p.x, p.y, 12, '#ffe169', 80);
  }
  if (earned === 3) Sound.sparkle();
}
$('continue').onclick = () => {
  Sound.click(); closeOverlay('done');
  if (L % PER_WORLD === 0) worldFinale(worldOf(L)); else askRemind(() => { pendingHop = 0; startLevel(L + 1); });
};
$('toWorld').onclick = () => { Sound.click(); closeOverlay('done'); askRemind(() => { world = worldOf(L); show('map'); }); };
/* Reminders to come back exist in the iPhone app only, where ios-app/src/remind.js puts self.Reminders; on the web nothing of this shows. The question comes once,
   after a win, and only a yes brings up the iPhone's own question. */
function askRemind(go) {
  if (!Remind || save.unlocked < 5 || !Remind.mayAsk()) return go();
  $('remindArt').innerHTML = [3, 0, 2].map(f => `<img src="${art(f)}" alt="">`).join(''); openOverlay('remind'); $('remindYes').focus({ preventScroll: true });
  const end = async yes => { if (!$('remindYes').onclick) return; $('remindYes').onclick = $('remindNo').onclick = null; Sound.click(); try { await (yes ? Remind.set(true) : Remind.no()); } catch (e) { /* the game goes on */ } closeOverlay('remind'); go(); };
  $('remindYes').onclick = () => end(true); $('remindNo').onclick = () => end(false);
}
if (Remind) {
  $('remindRow').hidden = false;
  $('remindOn').onchange = async e => { const want = e.target.checked; Sound.click(); $('remindNote').hidden = true; await Remind.set(want).catch(() => {}); e.target.checked = Remind.on(); $('remindNote').hidden = !want || Remind.on(); };
}
$('replay').onclick = () => { Sound.click(); closeOverlay('done'); pendingHop = 0; startLevel(L); };
/* Level 25 of a world: celebrate, then reveal and open the next world. */
async function worldFinale(w) {
  const o = $('orbit'), nx = WORLDS[w + 1], built = worldBuilt(w + 1), many = LEVELS[lastOf(w) - 1].cells.length, btn = $('worldBtn');
  $('worldTitle').innerHTML = `${WORLDS[w].name}<br>complete!`; $('worldStars').textContent = `${starsIn(w)} of ${PER_WORLD * 3} stars`;
  btn.textContent = 'Back to map'; btn.style.visibility = 'hidden';
  o.innerHTML = icon('star') + [...Array(many)].map((_, f) => `<img src="${art(f)}" alt="">`).join('');
  $('arrive').hidden = true;
  $('worldDone').hidden = false; gsap.fromTo('#worldDone', { clipPath: 'circle(0% at 50% 34%)' }, { clipPath: 'circle(120% at 50% 34%)', duration: 1.1, ease: 'power2.inOut', clearProps: 'clipPath' });
  Sound.world(); buzz([30, 60, 30, 60, 90]); const wd = Math.min(app.clientWidth * (many > 10 ? Math.min(0.125, 2.25 / many) : 0.17), 88), r = Math.min(app.clientWidth * 0.4, app.clientHeight * 0.255), s = { a: 0, k: 0 };
  const put = () => o.querySelectorAll('img').forEach((m, i) => { const a = s.a + i / many * Math.PI * 2 - Math.PI / 2; m.style.width = wd + 'px'; m.style.transform = `translate(${Math.cos(a) * r * s.k - wd / 2}px,${Math.sin(a) * r * s.k - wd / 2}px) scale(${0.3 + 0.7 * s.k})`; }); put(); s.put = put;
  gsap.to(s, { k: 1, duration: 1.6, delay: 0.5, ease: 'elastic.out(1,.6)', onUpdate: put });
  if (!calm) gsap.to(s, { a: Math.PI * 2, duration: 26, ease: 'none', repeat: -1, onUpdate: put, id: 'orbit' });
  gsap.from(['#worldTitle', '#worldStars'], { scale: 0, duration: 0.7, stagger: 0.18, delay: 0.9, ease: 'back.out(2)', clearProps: 'transform' }); FX.confetti(150);
  setTimeout(() => Sound.say('world', { must: true }), 1500);
  await wait(3.4); if ($('worldDone').hidden) return;
  if (built) return arrive(w + 1, o, s);
  if (nx) {
    const T = $('worldTitle'), P = $('worldStars'); gsap.fromTo([T, P], { scale: 1 }, { scale: 0.6, opacity: 0, duration: 0.18, onComplete() {
      T.textContent = `Next: ${nx.name}`; P.textContent = `Levels ${firstOf(w + 1)}–${lastOf(w + 1)} are growing`; gsap.to([T, P], { scale: 1, opacity: 1, duration: 0.6, stagger: 0.1, ease: 'back.out(2.2)', clearProps: 'transform,opacity' }); } });
    await wait(0.6);
  }
  btn.style.visibility = ''; gsap.from(btn, { scale: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }); btn.focus({ preventScroll: true });
  btn.onclick = () => { btn.onclick = null; Sound.click(); const x = gsap.getById('orbit'); if (x) x.kill(); closeOverlay('worldDone'); world = w; show('map'); };
}
/* The next world opens: the fruits of the old one burst away, and the new scenery grows over the whole screen with its own music and weather. */
async function arrive(w, o, ring) {
  const W = WORLDS[w], el = $('arrive'), scene = el.querySelector('.scene'), [tag2, name, levels] = el.querySelector('.sky2').children, go = $('arriveGo'), letters = [];
  el.dataset.w = w; scene.style.backgroundImage = `url(${W.scene})`; const pic = new Image(); pic.src = W.scene; await Promise.race([pic.decode().catch(() => {}), wait(1.5)]); if ($('worldDone').hidden) return;
  el.querySelector('.petals').innerHTML = calm ? '' : [...Array(16)].map((_, i) => `<i class="petal" style="left:${i * 6.3 - 4}%;scale:${1 + i % 3 * 0.35};animation-duration:${5 + i * 1.3 % 4}s;animation-delay:${-i * 1.7}s"></i>`).join('');
  name.replaceChildren(...W.name.split(' ').map(word => { const line = document.createElement('span'); for (const c of word) { const i = document.createElement('i'); i.textContent = c; letters.push(i); line.append(i); } return line; })); name.setAttribute('aria-label', W.name);
  levels.textContent = `Levels ${firstOf(w)}–${lastOf(w)}`;
  gsap.killTweensOf(ring, 'k'); gsap.to(ring, { k: 0.72, duration: 0.28, ease: 'power2.out', onUpdate: ring.put }); gsap.to(['#worldTitle', '#worldStars'], { scale: 0.6, opacity: 0, duration: 0.25 }); Sound.hint(); await wait(0.3); if ($('worldDone').hidden) return;
  gsap.to(ring, { k: 3.4, duration: 0.55, ease: 'power2.in', onUpdate: ring.put, onComplete() { const x = gsap.getById('orbit'); if (x) x.kill(); } }); gsap.to(o.querySelector('svg'), { scale: 0, rotation: 200, transformOrigin: '50% 50%', duration: 0.3, ease: 'back.in(2)' }); await wait(0.28); if ($('worldDone').hidden) return;
  gsap.set([tag2, levels, go], { autoAlpha: 0 }); gsap.set(letters, { opacity: 0 }); el.hidden = false; setMood(w); Sound.world(); buzz([20, 30, 60, 30, 60]);
  if (calm) gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 }); else { gsap.fromTo(el, { clipPath: 'circle(0% at 50% 34%)' }, { clipPath: 'circle(120% at 50% 34%)', duration: 0.8, ease: 'power2.inOut', clearProps: 'clipPath' }); gsap.fromTo(scene, { scale: 1.22 }, { scale: 1, duration: 2.4, ease: 'power2.out' }); }
  gsap.fromTo(tag2, { scale: 0, rotation: -14 }, { scale: 1, rotation: -3, autoAlpha: 1, duration: 0.55, delay: 0.5, ease: 'back.out(2.4)' });
  gsap.fromTo(letters, { y: calm ? 0 : -46, scale: calm ? 1 : 0.4, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.6, delay: 0.7, stagger: 0.045, ease: 'back.out(2.2)' });
  gsap.fromTo(levels, { scale: 0.5 }, { scale: 1, autoAlpha: 1, duration: 0.5, delay: 1.35, ease: 'back.out(2)' });
  setTimeout(() => { if (el.hidden) return; FX.confetti(150); Sound.sparkle(); }, 800); Sound.say('next', { delay: 1, must: true });
  await wait(1.7); if ($('worldDone').hidden) return; gsap.fromTo(go, { scale: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }); go.focus({ preventScroll: true });
  go.onclick = () => { go.onclick = null; Sound.click(); const x = gsap.getById('orbit'); if (x) x.kill(); travel(w); closeOverlay('worldDone'); };
}

/* ---------- coins and the fruit shop ---------- */
const thousands = v => Math.round(v).toLocaleString('en-US');
let shown = null, coinTween;                                             // the balance as it is on the screen now; it runs towards the real one
function drawCoins(now) {
  gift(); if (opening && !now) return;                                      // the prize is still in the chest
  const to = Purse.coins(save), put = v => { shown = v; document.querySelectorAll('.coins').forEach(b => { b.textContent = thousands(v); }); };
  if (coinTween) coinTween.kill(); if (shown === null || now || calm || shown === to) return put(to);
  const o = { v: shown }; coinTween = gsap.to(o, { v: to, duration: Math.min(1.4, 0.6 + Math.abs(to - shown) / 9000), delay: 0.25, ease: 'power2.out', onUpdate: () => put(o.v), onComplete: () => put(to) });
  document.querySelectorAll('.coinPill svg').forEach(s => gsap.fromTo(s, { rotationY: 0 }, { rotationY: 720, duration: 1, delay: 0.25, ease: 'power2.out', clearProps: 'transform' }));
}
/* Every fruit on the screen changes its look at once. The pictures keep their size and place, so the puzzle stays the same. */
function reskin() {
  document.querySelectorAll('#app img').forEach(m => { if (m.closest('#shop,#pack,#unlocked')) return; const k = /img\/(?:skins\/\w+\/)?(\w+)\.webp$/.exec(m.src), f = k ? FRUITS.findIndex(F => F.id === k[1]) : -1; if (f >= 0 && !m.src.endsWith('/' + art(f))) m.src = art(f); });
  if (save.skin) setTimeout(() => FRUITS.forEach((_, f) => { new Image().src = art(f); }), 2500);
}
const byId = id => FRUITS.findIndex(F => F.id === id), SHOWN = ['strawberry', 'apple', 'pineapple', 'banana', 'grapes', 'watermelon', 'cherry', 'orange', 'kiwi', 'lemon', 'dragonfruit', 'quince'].map(byId);
const TRIO = { '': [1, 0, 6], summer: [11, 22, 0], chocolate: [1, 18, 2], pixel: [2, 15, 10], gummy: [6, 18, 14], halloween: [15, 0, 11], frozen: [10, 22, 18], golden: [6, 15, 3] };
const CLASSIC = { id: '', name: 'Classic Fruits', price: 0, blurb: 'The fruits you started with. Always yours.' };
const packOf = id => SKINS.find(s => s.id === id) || CLASSIC, owned = id => !id || save.skins.includes(id);
const stateOf = s => save.skin === s.id ? 'on' : owned(s.id) ? 'owned' : Purse.coins(save) >= s.price ? 'can' : 'locked';
const priceTag = s => `<span class="price">${icon('coin')}${thousands(s.price)}</span>`;
/* Two shelves: everything there is, and the locker with the looks the player has. In the locker one tap puts a look on. */
let locker = false, sureHint = false, sureTimer;
/* Extra hints stand on top of the shop. Bought with two taps, like the collections. */
function hintCard() {
  const have = Purse.coins(save), can = have >= HINT_PRICE, left = HINT_PRICE - have, n = save.hints;
  return `<div class="hintCard"><span class="bulb">${icon('bulb')}<b id="hintsHeld">${n}</b></span><span class="what"><b>Extra hint</b><span>You have ${n} ${n === 1 ? 'hint' : 'hints'}. A hint shows one right move, or a fruit that blocks the path.</span>${can
    ? `<button class="btn ${sureHint ? 'coral' : 'honey'}" id="buyHint" aria-label="${sureHint ? 'Tap again to buy' : `Buy one hint for ${thousands(HINT_PRICE)} coins`}">${sureHint ? 'Tap again to buy' : `Buy for ${icon('coin')}${thousands(HINT_PRICE)}`}</button>`
    : `<span class="foot"><span class="price">${icon('coin')}${thousands(HINT_PRICE)}</span><span class="saved"><i style="width:${Math.max(3, have / HINT_PRICE * 100)}%"></i><em>${thousands(left)} to go</em></span></span>`}</span></div>`;
}
/* Fruit chests. The day changes at midnight in Israel, for everybody; the server keeps the count, and the phone's clock only decides what the button says. */
let sureChest = false, chestTimer, opening = false;
const inIsrael = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const nowThere = () => { const p = Object.fromEntries(inIsrael.formatToParts(new Date()).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, left: 1440 - p.hour * 60 - +p.minute }; };
const freeChest = () => !!(Players.net && Players.cur()) && ((save.chest || {}).free || '') < nowThere().day;
const chestsLeft = () => { const c = save.chest || {}; return CHEST.aDay - (c.day === nowThere().day ? c.n || 0 : 0); };
function gift() { const g = $('gift'), on = freeChest(); if (g.hidden === !on) return; g.hidden = !on; $('shopBtn').setAttribute('aria-label', on ? 'Fruit Shop, a free chest is waiting' : 'Fruit Shop'); if (on && !calm) gsap.fromTo(g, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'back.out(2.5)', clearProps: 'transform' }); }
const untilFree = () => { const m = nowThere().left; return `Free chest in ${m >= 60 ? Math.floor(m / 60) + 'h' : m + 'm'}`; };      // whole hours; minutes in the last hour only
function chestCard() {
  const have = Purse.coins(save), me = Players.cur(), free = freeChest(), left = CHEST.price - have, price = `${icon('coin')}${thousands(CHEST.price)}`, more = `<small>You can buy ${chestsLeft()} more today</small>`;
  const foot = !me ? '<button class="btn sage big" id="openChest">Log in to open</button><small>Every player gets a free chest every day</small>'
    : free ? '<button class="btn sage big" id="openChest">Open for free</button><small>One free chest every day</small>'
    : chestsLeft() <= 0 ? `<button class="btn lav big" disabled>That is all for today</button>`
    : left > 0 ? `<span class="foot"><span class="price">${price}</span><span class="saved"><i style="width:${Math.max(3, have / CHEST.price * 100)}%"></i><em>${thousands(left)} to go</em></span></span>${more}`
    : `<button class="btn ${sureChest ? 'coral' : 'honey'} big" id="openChest" aria-label="${sureChest ? 'Tap again to buy' : `Open a chest for ${thousands(CHEST.price)} coins`}">${sureChest ? 'Tap again to buy' : `Open for ${price}`}</button>${more}`;
  return `<div class="chestCard"><div class="top">${free || !me ? '<span class="free">FREE</span>' : `<span class="timer"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/></svg><span id="nextFree">${untilFree()}</span></span>`}<img src="img/chest-closed.webp" alt=""><button class="round lav" id="showOdds" aria-label="What can be inside?">?</button></div><div class="in"><b>Fruit Chest</b><p>Coins or a hint. There is always something inside!</p>${foot}</div></div>`;
}
function redrawChest() { const c = $('shopList').querySelector('.chestCard'); if (c) c.outerHTML = chestCard(); }
/* a new day may begin while the game is open */
setInterval(() => { if (document.hidden || opening) return; gift(); if ($('shop').hidden) return; const t = $('nextFree'); if (t && freeChest()) redrawChest(); else if (t) t.textContent = untilFree(); }, 20000);
$('oddsList').innerHTML = CHEST.odds.map(([p, c]) => `<div class="${p < 5 ? 'rare' : ''}">${icon(c ? 'coin' : 'bulb')}<b>${c ? thousands(c) : '1 hint'}</b>${p < 5 ? '<i>rare</i>' : ''}<em>${p}%</em></div>`).join('');
function tapChest() {
  if (opening) return; clearTimeout(chestTimer); if (!Players.cur()) { Sound.click(); return openPlayers(); }
  const free = freeChest(); if (!free && Purse.coins(save) < CHEST.price) return redrawChest();
  if (!free && !sureChest) { sureChest = true; Sound.click(); redrawChest(); chestTimer = setTimeout(() => { sureChest = false; redrawChest(); }, 4000); return; }
  sureChest = false; Sound.click(); openChest(!free);
}
async function openChest(buy) {
  const me = Players.cur(); opening = true; const o = $('chest'), box = $('chestBox'), shut = box.querySelector('.shut'), wide = box.querySelector('.wide'), won = $('chestWon'), ok = $('chestOk'), title = $('chestTitle'), rays = o.querySelector('.rays');
  store(); gsap.set([shut, wide, won, ok, title, rays, box], { clearProps: 'all' }); gsap.set([wide, won, ok, rays], { autoAlpha: 0 }); title.textContent = ''; won.innerHTML = ''; o.hidden = false; const asked = Players.chest(buy).then(r => ({ r }), e => ({ e }));
  gsap.fromTo(o, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, clearProps: 'opacity,visibility' });
  if (!calm) gsap.fromTo(shut, { y: -320, scaleY: 1.1 }, { y: 0, scaleY: 1, duration: 0.6, ease: 'bounce.out' }); setTimeout(() => { Sound.pop(2); buzz(20); }, calm ? 0 : 230);
  await wait(calm ? 0.3 : 0.7); const shake = calm ? null : gsap.timeline({ repeat: -1, repeatDelay: 0.18, onRepeat: () => buzz(12) }).to(shut, { rotation: -4, x: -5, duration: 0.07 }).to(shut, { rotation: 4, x: 5, scaleY: 1.03, duration: 0.09, repeat: 3, yoyo: true }).to(shut, { rotation: 0, x: 0, scaleY: 1, duration: 0.08 });
  const [{ r, e }] = await Promise.all([asked, wait(calm ? 0.2 : 1.25)]); if (shake) shake.kill();
  if (Players.cur() !== me) { opening = false; return closeOverlay('chest'); }         // the login ended meanwhile: the prize is with the player, not with whoever is here now
  if (!r) {                                                                  // nothing was opened and nothing was paid
    opening = false; closeOverlay('chest'); if (!e || e.code === 'logged_out') return; const no = e.why; drawCoins(); redrawChest(); Sound.error(); const t = $('shopList').querySelector('.chestCard p');
    if (t) { t.className = 'oops'; t.textContent = no === 'no_free' ? 'Today\'s free chest was opened already.' : no === 'enough_today' ? 'You opened all the chests of today.' : no === 'no_coins' ? 'Not enough coins yet.' : e.code === 'offline' ? 'No connection. Check your internet and try again.' : 'Something went wrong. Try again in a minute.'; } return;
  }
  const s = Purse.join(Object.assign(fresh(), r.save)); save = s; store(); showHints(); const big = r.coins >= 1000;
  if (!calm) await new Promise(f => gsap.timeline({ onComplete: f }).to(shut, { scaleY: 0.84, scaleX: 1.08, rotation: 0, x: 0, duration: 0.16, ease: 'power2.out' }).to(shut, { scaleY: 1.16, scaleX: 0.95, duration: 0.1, ease: 'power2.in' }));
  gsap.set(shut, { autoAlpha: 0 }); gsap.set(wide, { autoAlpha: 1 }); if (!calm) gsap.fromTo(wide, { scaleY: 1.14, scaleX: 0.95 }, { scaleY: 1, scaleX: 1, duration: 0.8, ease: 'elastic.out(1.1,.4)' });
  title.textContent = r.coins === 2000 ? 'Wow, the rare prize!' : 'You got'; won.innerHTML = r.coins ? `${icon('coin')}<b>${thousands(r.coins)}</b>` : `${icon('bulb')}<b>1 hint</b>`;
  const p = local(box); Sound.sparkle(); buzz([20, 40, 20, 40, 60]); FX.sparkle(p.x, p.y, 26, '#ffe169', 170); FX.confetti(r.coins === 2000 ? 220 : big ? 140 : 70);
  gsap.to(rays, { autoAlpha: 1, duration: 0.5 }); if (calm) gsap.set(won, { autoAlpha: 1 }); else { gsap.set(won, { autoAlpha: 1 }); gsap.fromTo(won, { y: 170, scale: 0.2 }, { y: 0, scale: 1, duration: 0.75, ease: 'back.out(1.7)' }); gsap.fromTo(title, { scale: 0 }, { scale: 1, duration: 0.5, delay: 0.25, ease: 'back.out(2)' }); }
  if (big || !r.coins) Sound.say('wow', { delay: 0.35 }); if (r.coins === 2000) setTimeout(() => { if (!o.hidden) FX.confetti(180); }, 700);
  gsap.fromTo(ok, { scale: calm ? 1 : 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, delay: calm ? 0 : 0.7, ease: 'back.out(2)' }); ok.focus({ preventScroll: true });
  ok.onclick = () => {
    ok.onclick = null; Sound.click(); opening = false; const from = local(won), n = r.coins ? Math.min(14, 5 + Math.round(r.coins / 150)) : 1; closeOverlay('chest'); drawShop(); const to = local(r.coins ? $('shop').querySelector('.coinPill svg') : $('shopList').querySelector('.bulb'));
    if (r.coins) drawCoins(); else gift(); if (calm) return;
    for (let i = 0; i < n; i++) { const c = document.createElement('div'); c.className = 'flyCoin'; c.innerHTML = icon(r.coins ? 'coin' : 'bulb'); $('fxFruit').append(c); gsap.fromTo(c, { x: from.x - 14 + (i % 4 - 1.5) * 16, y: from.y - 14 + (i % 3 - 1) * 12, scale: r.coins ? 1.1 : 1.8 }, { x: to.x - 14, y: to.y - 14, scale: 0.8, rotation: r.coins ? 200 : 0, duration: 0.6, delay: i * 0.045, ease: 'power2.in', onComplete: () => { if (!i) FX.sparkle(to.x, to.y, 16, '#ffe169', 80); c.remove(); } }); }
    if (r.coins) setTimeout(() => Sound.buy(), 420); else setTimeout(() => { Sound.pop(4); const h = $('hintsHeld'); if (h) gsap.fromTo(h.parentNode, { scale: 1.3 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2,.4)', clearProps: 'transform' }); }, 620);
  };
}
function redrawHint() { const c = $('shopList').querySelector('.hintCard'); if (c) c.outerHTML = hintCard(); }
function tapHint() {
  clearTimeout(sureTimer); if (!sureHint) { sureHint = true; Sound.click(); redrawHint(); sureTimer = setTimeout(() => { sureHint = false; redrawHint(); }, 4000); return; }
  sureHint = false; const next = Purse.buyHint(save); if (!next) return redrawHint();
  save = next; store(); Players.confirm(); Sound.buy(); buzz([20, 40, 30]); drawCoins(); showHints(); drawShop(); coach('');
  const from = local($('shop').querySelector('.coinPill svg')), b = $('shopList').querySelector('.bulb'), to = local(b);
  if (!calm) for (let i = 0; i < 6; i++) { const c = document.createElement('div'); c.className = 'flyCoin'; c.innerHTML = icon('coin'); $('fxFruit').append(c); gsap.fromTo(c, { x: from.x - 14, y: from.y - 14, scale: 0.6 }, { x: to.x - 14, y: to.y - 14, scale: 1.1, rotation: 200, duration: 0.45, delay: i * 0.05, ease: 'power2.in', onComplete: () => c.remove() }); }
  setTimeout(() => { if ($('shop').hidden) return; FX.sparkle(to.x, to.y, 20, '#ffe169', 100); const n = $('hintsHeld'); if (n) gsap.fromTo(n.parentNode, { scale: 1.3 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2,.4)', clearProps: 'transform' }); }, calm ? 0 : 560);
}
function drawShop() {
  const have = Purse.coins(save), mine = [CLASSIC, ...SKINS.filter(s => owned(s.id))];
  $('tabAll').setAttribute('aria-selected', !locker); $('tabMine').setAttribute('aria-selected', locker); $('mineCount').textContent = mine.length; $('shopList').classList.toggle('mine', locker);
  if (locker) {
    $('shopList').innerHTML = mine.map(s => { const on = save.skin === s.id; return `<button class="pack ${s.id || 'classic'} ${on ? 'on' : 'owned'}" data-wear="${s.id}" aria-pressed="${on}" aria-label="${s.name}${on ? ', equipped' : ', tap to equip'}"><span class="stage"><i class="awning"></i>${(TRIO[s.id] || TRIO['']).map(f => `<img src="${artIn(f, s.id)}" alt="">`).join('')}</span><span class="about"><b>${s.name.replace(' Fruits', '')}</b><span class="tag ${on ? 'on' : ''}">${on ? 'Equipped' : 'Equip'}</span></span></button>`; }).join('')
      + (mine.length < 2 ? '<p class="none">Collections you buy in the shop wait for you here.</p>' : '');
    return;
  }
  $('shopList').innerHTML = (Players.net ? `<h3>Chests</h3>${chestCard()}<h3>Hints</h3>` : '') + hintCard() + (Players.net ? '<h3>Fruit collections</h3>' : '') + [...SKINS.filter(s => !s.off || owned(s.id)), CLASSIC].map(s => {
    const st = stateOf(s), left = s.price - have, foot = st === 'on' ? '<span class="tag on">Equipped</span>' : st === 'owned' ? '<span class="tag">Owned</span>' : priceTag(s);
    return `<button class="pack ${s.id || 'classic'} ${st}" data-pack="${s.id}" aria-label="${s.name}, ${{ on: 'equipped', owned: 'owned', can: `${thousands(s.price)} coins, you can buy it`, locked: `${thousands(s.price)} coins, ${thousands(left)} to go` }[st]}">
      <span class="stage"><i class="awning"></i>${(TRIO[s.id] || TRIO['']).map(f => `<img src="${artIn(f, s.id)}" alt="">`).join('')}${st === 'locked' ? `<span class="lock">${icon('lock')}</span>` : ''}</span>
      <span class="about"><b>${s.name}</b><span class="blurb">${s.blurb}</span><span class="foot">${foot}${st === 'can' ? '<span class="tag can">You can buy it!</span>' : st === 'locked' ? `<span class="saved"><i style="width:${Math.max(3, have / s.price * 100)}%"></i><em>${thousands(left)} to go</em></span>` : ''}</span></span></button>`;
  }).join('');
}
['tabAll', 'tabMine'].forEach((t, i) => { $(t).onclick = () => { if (locker === !!i) return; locker = !!i; Sound.click(); drawShop(); $('shopList').scrollTop = 0; if (!calm) gsap.from($('shopList').children, { scale: 0.9, autoAlpha: 0, duration: 0.3, stagger: 0.03, ease: 'back.out(1.6)', clearProps: 'all' }); }; });
function openShop() {
  locker = sureHint = sureChest = false;
  drawCoins(true); drawShop(); const o = $('shop'); o.hidden = false; $('shopList').scrollTop = 0;
  gsap.fromTo(o, { yPercent: 100 }, { yPercent: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform' });
  if (!calm) gsap.from([...$('shopList').children].slice(0, 4), { y: 70, autoAlpha: 0, duration: 0.5, delay: 0.15, stagger: 0.07, ease: 'back.out(1.5)', clearProps: 'all' });
}
const closeShop = () => gsap.to($('shop'), { yPercent: 100, duration: 0.3, ease: 'power2.in', clearProps: 'transform', onComplete() { $('shop').hidden = true; } });
let packId = '', sureBuy = false;
function drawPack() {
  const s = packOf(packId), st = stateOf(s), b = $('packGo'), left = s.price - Purse.coins(save);
  $('packName').textContent = s.name; $('packBlurb').textContent = s.blurb;
  b.className = 'btn wide ' + { on: 'lav', owned: 'sage', can: sureBuy ? 'coral' : 'honey', locked: 'lav' }[st]; b.disabled = st === 'locked' || (st === 'on' && !packId);
  b.innerHTML = { on: packId ? 'Unequip' : 'Equipped', owned: 'Equip', can: sureBuy ? 'Tap again to buy' : `Buy for ${icon('coin')}${thousands(s.price)}`, locked: `${icon('lock')}${thousands(left)} more coins` }[st];
  $('packNote').textContent = { on: packId ? 'You are wearing this collection.' : 'You are wearing the classic look.', owned: 'Yours for good. Change looks whenever you like.', can: sureBuy ? `You will have ${thousands(-left)} coins left.` : 'One price for every fruit, also those of future worlds.', locked: 'Every new star earns 100 coins.' }[st];
}
function openPack(id) {
  packId = id; sureBuy = false; const hex = `<svg viewBox="0 0 100 114" aria-hidden="true"><path class="side" d="${roundHex(50, 61, 52, 0.2)}"/><path class="face" d="${roundHex(50, 54, 52, 0.2)}"/></svg>`;
  $('packGrid').className = id || 'classic'; $('packGrid').innerHTML = SHOWN.map(f => `<span>${hex}<img src="${artIn(f, id)}" alt="${FRUITS[f].name}"></span>`).join(''); drawPack(); openOverlay('pack'); $('pack').querySelector('.panel').scrollTop = 0;
  if (!calm) gsap.from('#packGrid img', { scale: 0, duration: 0.45, delay: 0.12, stagger: 0.03, ease: 'back.out(2)', clearProps: 'transform' });
}
function equip(id) {
  if (!owned(id)) return; save.skin = id; store(); reskin(); drawWho(); drawShop(); Sound.sparkle(); buzz(20);
}
$('shopList').addEventListener('click', e => { if (e.target.closest('#buyHint')) return tapHint(); if (e.target.closest('#openChest')) return tapChest(); if (e.target.closest('#showOdds')) { Sound.click(); return openOverlay('odds'); } const c = e.target.closest('.pack'); if (!c) return;
  if (c.dataset.wear !== undefined) { const id = c.dataset.wear; if (id === save.skin) return Sound.click(); equip(id); const n = $('shopList').querySelector('.pack.on'), p = local(n); FX.sparkle(p.x, p.y, 18, '#fff6a0', 110); gsap.fromTo(n, { scale: 0.93 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.5)', clearProps: 'transform' }); return; }
  Sound.click(); openPack(c.dataset.pack); });
$('packGo').onclick = () => {
  const s = packOf(packId), st = stateOf(s);
  if (st === 'on') { equip(''); drawPack(); return; }
  if (st === 'owned') { equip(packId); drawPack(); const p = local($('packGrid')); FX.sparkle(p.x, p.y, 26, '#fff6a0', 150); return; }
  if (st !== 'can') return nudge($('packGo'));
  if (!sureBuy) { sureBuy = true; Sound.click(); drawPack(); return; }
  const next = Purse.buy(save, packId); sureBuy = false; if (!next) return drawPack();
  save = next; store(); Players.confirm(); celebrate(s);
};
/* A new collection: the coins leave the purse, then its fruits burst out. */
async function celebrate(s) {
  Sound.buy(); buzz([20, 40, 20, 40, 80]); drawCoins(); const from = local($('shop').querySelector('.coinPill svg')), to = local($('packGrid'));
  if (!calm) for (let i = 0; i < 9; i++) { const c = document.createElement('div'); c.className = 'flyCoin'; c.innerHTML = icon('coin'); $('fxFruit').append(c); gsap.fromTo(c, { x: from.x - 14, y: from.y - 14, scale: 0.6 }, { x: to.x - 14 + (i % 3 - 1) * 60, y: to.y - 14 + (Math.floor(i / 3) - 1) * 50, scale: 1.3, rotation: 200, duration: 0.55, delay: i * 0.05, ease: 'power2.in', onComplete() { FX.sparkle(to.x, to.y, 3, '#ffe169', 90); c.remove(); } }); }
  await wait(calm ? 0.1 : 0.95); closeOverlay('pack'); drawShop(); const o = $('unlocked'), ring = $('unlockRing');
  $('unlockName').textContent = s.name; $('unlockStay').textContent = save.skin ? `Keep ${packOf(save.skin).name}` : 'Not now'; o.className = 'overlay world got ' + s.id;
  const T = TRIO[s.id], out = SHOWN.filter(f => !T.includes(f)).slice(0, 9); ring.innerHTML = out.map(f => `<img src="${artIn(f, s.id)}" alt="">`).join('') + `<img class="hero" src="${artIn(T[1], s.id)}" alt="">`;
  o.hidden = false; gsap.fromTo(o, { clipPath: 'circle(0% at 50% 36%)' }, { clipPath: 'circle(120% at 50% 36%)', duration: 0.7, ease: 'power2.inOut', clearProps: 'clipPath' }); FX.confetti(160);
  const R = Math.min(app.clientWidth * 0.36, app.clientHeight * 0.21), wd = Math.min(app.clientWidth * 0.19, 84);
  ring.querySelectorAll('img:not(.hero)').forEach((m, i) => { const a = i / out.length * Math.PI * 2 - Math.PI / 2; m.style.width = wd + 'px'; gsap.fromTo(m, { x: -wd / 2, y: -wd / 2, scale: 0, rotation: -120 }, { x: Math.cos(a) * R - wd / 2, y: Math.sin(a) * R - wd / 2, scale: 1, rotation: 0, duration: 1, delay: 0.45 + i * 0.04, ease: 'elastic.out(1,.6)' }); });
  gsap.fromTo(ring.querySelector('.hero'), { xPercent: -50, yPercent: -50, scale: 0 }, { scale: 1, duration: 0.9, delay: 0.35, ease: 'elastic.out(1.1,.5)' });
  gsap.from(o.querySelectorAll('.worldText>*'), { scale: 0, duration: 0.6, delay: 0.8, stagger: 0.12, ease: 'back.out(1.8)', clearProps: 'transform' }); setTimeout(() => { if (!o.hidden) { Sound.say('wow', { must: true }); FX.confetti(90); } }, 1400);
}
$('unlockWear').onclick = () => { closeOverlay('unlocked'); equip(packId); };
$('unlockStay').onclick = () => { Sound.click(); closeOverlay('unlocked'); };

/* ---------- settings ---------- */
const SLIDERS = [['volMusic', 'music'], ['volSfx', 'sfx'], ['volVoice', 'voice']];
function syncSettings() { SLIDERS.forEach(([i, k]) => { $(i).value = save[k] * 100; $(i).style.setProperty('--v', save[k] * 100 + '%'); }); $('mute').checked = save.mute; $('talk').checked = save.talk; $('volVoice').disabled = !save.talk; $('vib').checked = save.vib; $('lockOn').checked = lockOn(); $('numOn').checked = numbersOn(); $('reset').textContent = 'Erase progress'; $('setMail').hidden = !(Players.net && Players.cur()); $('setMail').textContent = Players.hasMail() ? 'Change e-mail' : 'Add an e-mail'; drawGoogle(); if (Remind) { $('remindOn').checked = Remind.on(); $('remindNote').hidden = true; } }
SLIDERS.forEach(([i, k]) => { $(i).oninput = e => { save[k] = e.target.value / 100; e.target.style.setProperty('--v', e.target.value + '%'); applySound(); }; $(i).onchange = () => { store(); if (k === 'sfx') Sound.pop(2); if (k === 'voice') Sound.say('good', { delay: 0, must: true }); }; });
$('talk').onchange = e => { save.talk = e.target.checked; $('volVoice').disabled = !save.talk; store(); applySound(); Sound.click(); if (save.talk) Sound.say('good', { must: true }); else Sound.hush(); };
$('mute').onchange = e => { save.mute = e.target.checked; store(); applySound(); Sound.click(); };
$('vib').onchange = e => { save.vib = e.target.checked; store(); Sound.click(); buzz(30); };
$('reset').onclick = e => {
  Sound.click(); if (e.target.textContent === 'Erase progress') { e.target.textContent = 'Tap again to erase levels and stars. Coins and collections stay.'; return; }
  save.stars = {}; save.unlocked = 1; save.era = (save.era || 0) + 1; world = 0; store(); dropBoards(whose());   // the hint counter stays as it is
  closeOverlay('settings'); if (screen === 'menu') return; if (screen === 'map') buildMap(); else show('map');
};
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.act; if (drag) return; Sound.click();
  if (a === 'settings') { syncSettings(); openOverlay('settings'); seeGoogle(); } else if (a === 'close') closeOverlay('settings'); else if (a === 'closeWorlds') closeOverlay('worlds'); else if (a === 'shop') openShop(); else if (a === 'closeShop') closeShop(); else if (a === 'closePack') closeOverlay('pack'); else if (a === 'closeOdds') closeOverlay('odds'); else if (a === 'closePlayers') { if (face === 'code') $('codeDone').click(); else closeOverlay('players'); }
  else { if (screen === 'game') { stopHand(); coach(''); } show(a); }
}));
['settings', 'worlds', 'players', 'pack', 'odds'].forEach(o => $(o).addEventListener('click', e => { if (e.target === $(o) && !(o === 'players' && face === 'code')) closeOverlay(o); }));
addEventListener('keydown', e => { if (e.key === 'Escape') if (!$('howto').hidden) explained(); else if (opening) return; else if (!$('shop').hidden && $('pack').hidden && $('unlocked').hidden && $('odds').hidden && $('players').hidden) closeShop(); else ['settings', 'worlds', 'players', 'pack', 'odds'].forEach(o => $(o).hidden || closeOverlay(o)); });

/* ---------- players ---------- */
const lastWorld = () => Math.min(worldOf(save.unlocked), WORLDS.filter(w => w.road).length - 1);
const progress = s => { let t = 0; for (const l in s.stars) t += s.stars[l]; return `Level ${Math.min(s.unlocked, LEVELS.length)} · ${t} ${t === 1 ? 'star' : 'stars'}`; };
function refreshAll() { save = Purse.join(save); reskin(); drawCoins(true); world = lastWorld(); applySound(); syncSettings(); setMood(world); showHints(); drawWho(); }
function drawWho() {
  const p = Players.cur(), b = $('who'); b.querySelector('img').src = art(p ? p.fruit % 10 : 0);
  b.querySelector('b').textContent = p ? p.name : 'Log in'; b.querySelector('small').textContent = p ? progress(save) : 'or create a player';
}
function pickPlayer(p, stay) { save = Object.assign(fresh(), p.save); refreshAll(); if (!stay) closeOverlay('players'); hello(); }
const hello = () => { Sound.sparkle(); gsap.fromTo('#who', { scale: 0.7 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.1,.5)', clearProps: 'transform' }); };
/* One panel, four faces: signup, login, protect (a player from before passwords) and me (logged in). */
let face = 'signup', sureDrop = false, checking = false, googleNews = '';        // googleNews: news that stays in the panel until it shows something else
const MIN_PASS = Players.net ? 8 : 6;
/* What a new password needs. Shown while it is typed, each line with a tick once it is met. Passwords from before this list keep working. */
const TIPS = [[`${MIN_PASS} characters or more`, p => p.length >= MIN_PASS], ['A capital letter (A to Z)', p => /[A-Z]/.test(p)], ['A number (0 to 9)', p => /\d/.test(p)], ['A symbol, like ! ? . -', p => /[^\p{L}\p{M}\p{N}\s]/u.test(p)]];
$('passTips').innerHTML = TIPS.map(([t]) => `<li><svg aria-hidden="true"><use href="#i-tick"/></svg>${t}<span class="sr"></span></li>`).join('');
function drawTips(warn) { const p = $('playerPass').value; [...$('passTips').children].forEach((li, i) => { const ok = TIPS[i][1](p); li.classList.toggle('ok', ok); li.classList.toggle('miss', !!warn && !ok); li.lastChild.textContent = ok ? ', done' : ', missing'; }); return TIPS.every(t => t[1](p)); }
$('playerPass').addEventListener('input', () => { drawTips(); $('nameNote').textContent = ''; });
function drawPlayers() {
  const me = Players.cur(), card = $('playerMe');
  if (me) { card.querySelector('img').src = art(me.fruit % 10); card.querySelector('b').textContent = me.name; card.querySelector('span').textContent = progress(me.save); }
  $('changeMail').textContent = Players.hasMail() ? 'Change e-mail' : 'Add an e-mail'; $('mailSkip').textContent = face === 'drop' ? 'Keep my player' : Players.hasMail() ? 'Remove my e-mail' : 'Not now';
  $('googleMe').hidden = !(Players.google && me); $('googleMe').textContent = googleWord(); if (['link', 'unlink', 'need', 'first'].includes(face)) $('mailSkip').textContent = 'Not now';
  $('dropMe').textContent = sureDrop ? 'Tap again to delete the player and all progress' : 'Delete this player';
  $('keptWhere').textContent = googleNews && face === 'me' ? googleNews : ['login', 'recover', 'code', 'join'].includes(face) ? '' : Players.net ? face === 'link' ? 'Next, Google asks which account to use. The game learns neither your name nor your address, only that it is you.' : face === 'need' ? 'With a password you can log in without Google too. First Google checks that it is you.' : face === 'gjoin' ? 'Pick a nickname, not your full name. No password needed: Google opens this player on any phone.' : face === 'first' ? 'You will also get a recovery code, in case you forget it.' : face === 'unlink' ? 'You can still log in with your name and password.' : face === 'mail' ? 'Only used to help you get back in if you forget your password. No ads, and other players never see it.' : face === 'drop' ? 'This deletes the player with all levels, stars, coins and collections. It cannot be undone.' + (Players.bare() ? ' Google first checks that it is you.' : '') : face === 'signup' ? 'Pick a nickname, not your full name.' : Players.cloud() ? 'Saved to your account. Log in from any phone.' : 'No connection right now. Your progress is safe on this phone and will be sent later.' : (Players.cloud() ? 'Saved to your Claude account, so it follows you to other devices.' : 'Saved on this device.') + (face === 'me' ? '' : ' A lost password cannot be recovered yet.');
}
function playersView(f) {
  face = f; sureDrop = false; googleNews = ''; const isNew = ['signup', 'protect', 'recover', 'first'].includes(f), asks = ['mail', 'drop', 'link', 'unlink', 'need', 'first'].includes(f), noPass = f === 'gjoin' || f === 'need' || (f === 'mail' && !Players.hasMail()) || (Players.bare() && (f === 'mail' || f === 'drop')); $('goPlayer').className = `btn wide ${f === 'drop' ? 'coral' : 'sage'}`;
  $('playerMe').hidden = f !== 'me'; $('codeCard').hidden = f !== 'code'; $('joinCard').hidden = f !== 'join'; $('codeRow').hidden = f !== 'recover'; $('lostPass').hidden = !(Players.net && f === 'login'); $('passLabel').textContent = f === 'recover' ? 'New password' : 'Password'; $('playerForm').hidden = f === 'me' || f === 'code' || f === 'join'; $('nameRow').hidden = f === 'protect' || asks; $('mailRow').hidden = !(Players.net && f === 'mail'); $('passRow').hidden = $('passLabel').hidden = noPass; $('changeMail').hidden = !Players.net; $('fruitRow').hidden = $('ageRow').hidden = f !== 'signup' && f !== 'gjoin'; $('mailSkip').hidden = !asks; $('otherWay').hidden = f === 'protect' || asks; $('googleIn').hidden = !(Players.google && (f === 'login' || f === 'signup'));
  $('playersTitle').textContent = { signup: 'New player', login: 'Welcome back!', protect: 'Set a password', me: 'Your player', recover: 'New password', code: 'Recovery code', join: 'Keep these levels?', mail: 'E-mail', drop: 'Delete player?', link: 'Connect Google', unlink: 'Disconnect Google?', gjoin: 'New player', need: 'Choose a password', first: 'Choose a password' }[f];
  $('goPlayer').textContent = { signup: 'Create player', login: 'Log in', protect: 'Save password', recover: 'Save and log in', mail: 'Save e-mail', drop: 'Delete forever', link: 'Continue to Google', unlink: 'Disconnect', gjoin: 'Create player', need: 'Continue to Google', first: 'Save password' }[f] || ''; $('otherWay').textContent = f === 'login' ? 'Create a new player' : f === 'recover' ? 'Back to log in' : 'I already have a player';
  $('playerPass').value = ''; $('playerPass').placeholder = ''; $('passTips').hidden = !isNew; drawTips(); if (isNew) $('playerPass').setAttribute('aria-describedby', 'passTips'); else $('playerPass').removeAttribute('aria-describedby'); $('playerPass').autocomplete = isNew ? 'new-password' : 'current-password'; peek(false);
  $('nameNote').textContent = ''; drawPlayers();
}
const peek = on => { $('playerPass').type = on ? 'text' : 'password'; $('showPass').textContent = on ? 'Hide' : 'Show'; $('showPass').setAttribute('aria-pressed', on); };
const seeGoogle = () => Players.askGoogle().then(() => { if (!$('players').hidden) drawPlayers(); if (!$('settings').hidden) drawGoogle(); }, () => {});
const drawGoogle = () => { $('setGoogle').hidden = !(Players.google && Players.cur()); $('setGoogle').textContent = googleWord(); };
function googleWord() { return Players.bare() ? 'Choose a password' : Players.hasGoogle() ? 'Disconnect Google' : 'Connect Google'; }
function openPlayers() { const me = Players.cur(); seeGoogle(); playersView(me ? me.lock || Players.net ? 'me' : 'protect' : Players.live().length ? 'login' : 'signup'); openOverlay('players'); }
function guest() { save = Object.assign(fresh(), guestSave(), { music: save.music, sfx: save.sfx, voice: save.voice, talk: save.talk, mute: save.mute, vib: save.vib }); store(); refreshAll(); }
/* After a login: levels played on this phone without a player can be added to the player, so that they are never lost. */
function welcome(p) {
  const g = guestSave(), more = g && (g.unlocked > p.save.unlocked || Object.keys(g.stars).some(l => g.stars[l] > (p.save.stars[l] || 0)));
  pickPlayer(p, more); if (!more) return;
  $('joinText').textContent = `${progress(g)} were played on this phone without a player. Add them to ${p.name}?`; $('joinYes').textContent = `Add to ${p.name}`; playersView('join');
}
$('mailSkip').onclick = async () => {
  Sound.click(); if (['drop', 'link', 'unlink', 'need', 'first'].includes(face)) return playersView('me'); if (!Players.hasMail()) return closeOverlay('players'); if (checking) return; if (Players.bare()) return goGoogle('mail', { email: '' }); if (!$('playerPass').value) { $('nameNote').textContent = 'Type your password first.'; return $('playerPass').focus(); } checking = true;
  try { await Players.email('', $('playerPass').value); playersView('me'); } catch (x) { $('nameNote').textContent = x.code === 'wrong_password' ? 'Wrong password.' : x.status === 429 ? 'Too many tries. Wait a while and try again.' : x.code === 'offline' ? 'No connection. Check your internet and try again.' : 'Something went wrong. Try again in a minute.'; } finally { checking = false; }
};
const editMail = () => { Sound.click(); $('playerMail').value = ''; playersView('mail'); };
$('changeMail').onclick = editMail;
/* Nobody is asked for an e-mail any more: whoever wants to add one does it in Settings or in the player panel. */
$('setMail').onclick = () => { closeOverlay('settings'); editMail(); openOverlay('players'); };
/* A Google account as a second way in. The player stays the same one; it only gets another key. */
const trouble = x => ({ wrong_password: 'Wrong password.', offline: 'No connection. Check your internet and try again.', other_player: 'This Google account already opens another player.', other_account: 'This player has another Google account. Disconnect it first.', wrong_account: 'That is not the Google account of this player.', has_password: 'This player has a password already.', ticket: 'That took too long. Tap Continue with Google again.', storage: 'This browser does not let the game remember where you were. Log in with your password.' })[x.code] || (x.status === 429 ? 'Too many tries. Wait a while and try again.' : 'That did not work. Please try again.');
const askLink = () => { Sound.click(); playersView(Players.bare() ? 'need' : Players.hasGoogle() ? 'unlink' : 'link'); };
$('googleMe').onclick = askLink; $('setGoogle').onclick = () => { closeOverlay('settings'); askLink(); openOverlay('players'); };
async function goGoogle(what, more) { if (checking) return; checking = true; try { store(); await Players.travel(what, undefined, more); } catch (x) { $('nameNote').textContent = trouble(x); } finally { checking = false; } }
$('googleIn').onclick = () => { Sound.click(); goGoogle('login'); };
let newcomer = null, proven = null;        // what Google just said: about somebody who has no player yet, and about the player who wants a password
async function fromGoogle(t) {
  const tell = (f, msg) => { playersView(f); if (f === 'me') { googleNews = msg; drawPlayers(); } else $('nameNote').textContent = msg; if ($('players').hidden) openOverlay('players'); };
  checking = true; try {
    if (t.what === 'login') { if (!t.pass) return tell(Players.cur() ? 'me' : 'login', 'Google did not log you in. Try again, or use your password.'); let p;
      try { p = await Players.enter(t); } catch (x) { if (x.code !== 'not_linked' || !x.body.ticket) throw x; if (Players.cur()) return tell('me', 'That Google account has no player yet. Connect it here, or log out first to make a new player.'); newcomer = x.body; return tell('gjoin', ''); }
      if ($('players').hidden) openOverlay('players'); return welcome(p); }
    if (!Players.cur() || Players.cur().id !== t.id) return tell(Players.cur() ? 'me' : 'login', 'Nothing was changed, because you are not logged in as that player any more.');
    if (!t.pass) return tell('me', t.what === 'link' ? 'Nothing was connected.' : 'Nothing was changed.');
    if (t.what === 'first') { proven = t; return tell('first', ''); }
    if (t.what === 'mail') { await Players.email(t.email, t); return tell('me', t.email ? 'Your e-mail is saved.' : 'Your e-mail is removed.'); }
    if (t.what === 'drop') { const id = whose(); await Players.remove(id, t); dropBoards(id); guest(); return tell('signup', 'The player is deleted.'); }
    await Players.link(t); tell('me', 'Google is connected. From now on it opens this player on any phone.'); hello();
  } catch (x) { tell(Players.cur() ? 'me' : 'login', trouble(x)); } finally { checking = false; }
}
$('joinYes').onclick = () => {
  const g = guestSave(), all = { ...save.stars }; if (g) { for (const l in g.stars) all[l] = Math.max(all[l] || 0, g.stars[l]); save = Purse.join({ ...save, stars: all, unlocked: Math.max(save.unlocked, g.unlocked) }, save, g); store(); guestTaken(); }
  refreshAll(); closeOverlay('players'); hello();
};
$('joinNo').onclick = () => { Sound.click(); closeOverlay('players'); };
let picked = 0;
FRUITS.slice(0, 10).forEach((F, f) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="fruit" value="${f}" aria-label="${F.name}"${f ? '' : ' checked'}><img src="${art(f)}" alt="">`; l.firstChild.onchange = () => { picked = f; Sound.pop(f % 5); }; $('fruitPick').append(l); });
$('who').onclick = () => { Sound.click(); openPlayers(); };
$('otherWay').onclick = () => { Sound.click(); playersView(face === 'login' ? 'signup' : 'login'); };
$('showPass').onclick = () => { peek($('playerPass').type === 'password'); $('playerPass').focus(); };
$('logOut').onclick = async () => {
  if (checking) return; checking = true; Sound.click(); store(); const ok = await Players.logout(); checking = false;
  if (ok) { guest(); playersView('login'); } else $('keptWhere').textContent = 'No connection, so your latest progress is not saved yet. Log out when you are back online.';
};
$('lostPass').onclick = () => { Sound.click(); $('playerCode').value = ''; playersView('recover'); };
let afterCode = null;
function showCode(code, then) { afterCode = then; $('codeText').textContent = code; $('copyCode').textContent = 'Copy code'; playersView('code'); }
$('copyCode').onclick = () => { Sound.click(); Promise.resolve().then(() => navigator.clipboard.writeText($('codeText').textContent)).then(() => { $('copyCode').textContent = 'Copied'; }, () => { $('copyCode').textContent = 'Press and hold the code to copy'; }); };
$('codeDone').onclick = () => { Sound.click(); $('codeText').textContent = ''; const f = afterCode; afterCode = null; if (f) f(); };
$('dropMe').onclick = async () => {
  if (checking) return; Sound.click(); if (Players.net) return playersView('drop'); if (!sureDrop) { sureDrop = true; return drawPlayers(); }
  checking = true; const id = whose(); try { await Players.remove(id); dropBoards(id); } catch (x) { checking = false; $('keptWhere').textContent = 'Could not delete the player. Check your connection and try again.'; return; } checking = false; guest(); playersView(Players.live().length ? 'login' : 'signup'); };
$('playerForm').onsubmit = async e => {
  e.preventDefault(); if (checking) return;
  const name = $('playerName').value.trim().replace(/\s+/g, ' '), pass = $('playerPass').value, f = face;
  const mail = $('playerMail').value.trim(), badMail = () => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail);
  const no = (msg, el) => { $('nameNote').textContent = msg; el.focus(); nudge(el); };
  if (f === 'need') return goGoogle('first');
  if (f === 'drop' && Players.bare()) return goGoogle('drop');
  if (f === 'drop') {
    if (!pass) return no('Type your password first.', $('playerPass'));
    checking = true; $('goPlayer').disabled = true; $('nameNote').textContent = ''; let gone = false;
    const id = whose(); try { await Players.remove(id, pass); dropBoards(id); gone = true; }
    catch (x) { no(x.code === 'wrong_password' ? 'Wrong password. Forgot it? Log out and use your recovery code.' : x.status === 429 ? 'Too many tries. Wait a while and try again.' : x.code === 'offline' ? 'No connection. Check your internet and try again.' : 'Something went wrong. Try again in a minute.', $('playerPass')); }
    finally { checking = false; $('goPlayer').disabled = false; }
    if (gone) { document.activeElement.blur(); guest(); playersView(Players.live().length ? 'login' : 'signup'); } return;
  }
  if (f === 'link' || f === 'unlink') {
    if (!pass) return no('Type your password first.', $('playerPass'));
    checking = true; $('goPlayer').disabled = true; $('nameNote').textContent = '';
    try { if (f === 'link') { store(); await Players.travel('link', pass); } else { await Players.unlink(pass); playersView('me'); } }
    catch (x) { no(trouble(x), $('playerPass')); } finally { checking = false; $('goPlayer').disabled = false; } return;
  }
  if (f === 'mail') {
    if (badMail()) return no('Type a full e-mail address, like name@example.com.', $('playerMail'));
    if (Players.hasMail() && Players.bare()) return goGoogle('mail', { email: mail });
    if (Players.hasMail() && !pass) return no('Type your password first.', $('playerPass'));
    checking = true; $('goPlayer').disabled = true; $('nameNote').textContent = '';
    try { await Players.email(mail, pass); $('playerMail').blur(); $('playerMail').value = ''; closeOverlay('players'); hello(); }
    catch (x) { if (x.code === 'wrong_password') no('Wrong password.', $('playerPass')); else no(x.code === 'bad_email' ? 'That address does not look right. Check it.' : x.code === 'offline' ? 'No connection. Check your internet and try again.' : x.status === 429 ? 'Too many tries. Wait a while and try again.' : 'Something went wrong. Try again in a minute.', $('playerMail')); }
    finally { checking = false; $('goPlayer').disabled = false; } return;
  }
  if (f !== 'protect' && f !== 'first' && !name) return no('Type a name first.', $('playerName'));
  if (f === 'signup' && Players.taken(name)) return no('That name is taken. Try another.', $('playerName'));
  if (f === 'recover' && $('playerCode').value.replace(/[^a-z0-9]/gi, '').length !== 16) return no('Type the 16 letters and numbers of your code.', $('playerCode'));
  if (f !== 'gjoin' && !pass) return no('Type a password.', $('playerPass'));
  if (f !== 'login' && f !== 'gjoin' && !drawTips(true)) return no('The password needs everything on the list.', $('playerPass'));
  if (f === 'signup' && pass.toLowerCase() === name.toLowerCase()) return no('The password must differ from the name.', $('playerPass'));
  if ((f === 'signup' || f === 'gjoin') && !$('ageOk').checked) return no('Players are for ages 13 and up. Please tick the box. You can also play without a player.', $('ageOk'));
  checking = true; $('goPlayer').disabled = true; $('nameNote').textContent = '';
  try {
    let p;
    if (f === 'login') { p = await Players.login(name, pass); if (!p) return no('Wrong name or password.', $('playerPass')); if (typeof p === 'number') return no(`Too many tries. Wait ${p} seconds.`, $('playerPass')); }
    else if (f === 'recover') { const code = await Players.recover(name, $('playerCode').value, pass); try { await Players.login(name, pass); } catch (x) { /* the new code must still be shown */ } p = { code }; }
    else if (f === 'gjoin') { store(); p = await Players.join(newcomer, name, picked, save); newcomer = null; guestTaken(); $('ageOk').checked = false; p = Players.cur(); }      // no recovery code is shown: Google is the way back in
    else if (f === 'first') { p = await Players.firstPassword(pass, proven); proven = null; }
    else if (f === 'protect') { await Players.protect(pass); p = Players.cur(); }
    else { store(); p = await Players.create(name, picked, save, pass); guestTaken(); $('ageOk').checked = false; }   // a new player takes over what was played without one
    document.activeElement.blur(); $('playerName').value = $('playerPass').value = $('playerCode').value = $('playerMail').value = ''; if (!p) { playersView('login'); $('nameNote').textContent = 'Your player is ready. Tap Continue with Google to open it.'; } else if (p.code) showCode(p.code, () => Players.cur() ? welcome(Players.cur()) : playersView('login')); else welcome(p);
  } catch (x) {
    if (['ticket', 'other_player', 'wrong_account', 'has_password'].includes(x.code)) { playersView(f === 'first' ? 'need' : 'login'); $('nameNote').textContent = trouble(x); return; }
    const say = { offline: 'No connection. Check your internet and try again.', name_taken: 'That name is taken. Try another.', bad_name: 'Pick a shorter, simpler name.', weak_password: 'That password is too weak. Try a longer one.', leaked_password: 'That password is too weak. Try a longer one.', bad_email: 'That address does not look right. Check it.', wrong_code: 'Wrong name or code.', slow_down: 'Too many tries. Wait a while and try again.' };
    no(say[x.code] || (x.status === 429 ? say.slow_down : Players.net ? 'Something went wrong. Try again in a minute.' : 'This browser could not secure the password. Try another browser.'), $(/name/.test(x.code) ? 'playerName' : x.code === 'bad_email' ? 'playerMail' : x.code === 'wrong_code' ? 'playerCode' : 'playerPass'));
  }
  finally { checking = false; $('goPlayer').disabled = false; }
};
Players.on(m => {                                                              // news from another device
  if (!m) {                                                                    // the login ran out: nothing is erased, the player only has to log in again
    guest(); if (screen !== 'menu') show('menu'); $('shop').hidden = true; playersView('login'); $('playerName').value = Players.lapsed(); $('nameNote').textContent = 'Please log in again. Your levels are safe.'; if ($('players').hidden) openOverlay('players'); return;
  }
  save = Purse.join(Object.assign(fresh(), m)); reskin(); drawCoins(); if (!$('shop').hidden) drawShop();
  applySound(); showHints(); if (screen === 'map') buildMap(); else if (screen === 'menu') { world = lastWorld(); setMood(world); }
}, () => { drawWho(); if ($('players').hidden || checking || face === 'code') return; if (face === 'signup' && !$('playerName').value && !$('playerPass').value && !$('playerForm').contains(document.activeElement) && Players.live().length) playersView('login'); else drawPlayers(); });
drawWho(); Players.connect(); if (Players.back) fromGoogle(Players.back); const needs = () => !Players.cur() || !(Players.cur().lock || Players.net); if (needs()) setTimeout(() => { if (needs() && !checking && screen === 'menu' && $('players').hidden && $('settings').hidden) openPlayers(); }, 1100);

/* ---------- start ---------- */
applySound(); syncSettings(); setMood(world); showHints(); store(); setTimeout(warmUp, 2200);
['pointerup', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, () => Sound.start(), { passive: true }));
document.addEventListener('visibilitychange', () => document.hidden ? Sound.suspend() : Sound.resume());
/* iPhone browsers fire resize while scrolling, when their bars slide away. The map is drawn in percentages, so it only needs a rebuild when the width changes. */
addEventListener('focusout', () => setTimeout(() => { if (scrollY && !/INPUT/.test((document.activeElement || {}).tagName)) scrollTo(0, 0); }, 60));      // the keyboard may push the page up; put it back
let rz, lastW = innerWidth; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); if (innerWidth !== lastW) { lastW = innerWidth; if (screen === 'map') buildMap(); } }, 120); });
/* A new version is fetched in the background. It takes over by itself on the start screen, or on coming back to the app, but never in the middle of a level or a form. */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && self === top) {
  const sw = navigator.serviceWorker; let had = !!sw.controller, fresh = false;
  const seen = e => !!e && !e.hidden && e.getClientRects().length > 0;
  const swap = back => { if (fresh && !document.hidden && !seen($('game')) && !seen($('done')) && ![...document.querySelectorAll('[role=dialog]')].some(seen) && (back || seen($('play')))) { fresh = false; try { sessionStorage.setItem('fruitpath.again', '1'); } catch (e) { /* storage blocked */ } location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (had) fresh = true; else stock(); had = true; swap(); });
  /* It downloads the whole game for playing offline. That waits until the start screen is complete, so that the two do not share a slow connection. */
  const later = f => { const go = () => setTimeout(f, 6000); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); };
  later(() => sw.register('sw.js', { updateViaCache: 'none' }).then(r => r && document.addEventListener('visibilitychange', () => { if (document.hidden) return; r.update().catch(() => {}); swap(true); })).catch(() => {}));
  setInterval(swap, 1500, false);
}
self.FruitPath = { hints: () => save.hints, world: () => world, spots: w => roadOf(w).spots, state: () => ({ L, pos: pos && pos.slice(), count, seconds, screen, busy, earned }), tiles: () => tiles, slots: () => slots };
}
