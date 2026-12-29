/* Keeps the game on the phone, so that it opens at once and also without a connection.
   The three lists are written by tools/stamp.py; run it before publishing.
   Code is replaced as one set with every update. Pictures and sounds are kept from update to update, each until it changes itself.
   The maps and music of a world are fetched when the player gets there (game.js asks for the next world a little earlier), so new worlds never slow down the start. */
const STAMP = 'ec062b1273';
const CODE = ["./", "index.html", "privacy.html", "manifest.json", "css/game.css", "vendor/gsap.min.js", "js/audio.js", "js/engine.js", "js/fx.js", "js/game.js", "js/levels.js", "js/online.js", "js/players.js", "js/purse.js", "js/voice.js", "js/worlds.js"];
const MEDIA = {"audio/announcer.mp3": "894ea322ca", "audio/cloud.mp3": "feacdc9200", "audio/frost.mp3": "bdc196880f", "audio/garden.mp3": "eb12bbec55", "audio/harvest.mp3": "45e93a9f65", "audio/lagoon.mp3": "c62e8cc8e4", "audio/moonlit.mp3": "93ff1cc0fb", "audio/silence.mp3": "35768590c1", "fonts/baloo.woff2": "339b3f4abc", "fonts/titan.woff2": "e310aab4b9", "img/apple.webp": "2bab03eb1a", "img/banana.webp": "2aac9bc561", "img/cherry.webp": "a0c3677abe", "img/cloud.webp": "60ebc9f4f4", "img/dragonfruit.webp": "d3df3d31ee", "img/elderberry.webp": "12e1433221", "img/fig.webp": "0414fbd2a5", "img/frost.webp": "3cd7c24b5d", "img/garden.webp": "eb43fc31cd", "img/grapes.webp": "fb77f1c71d", "img/harvest.webp": "13a40a29dc", "img/honeydew.webp": "dfc46678c4", "img/icon-180.png": "9d00de764f", "img/icon-192.png": "2840d5c774", "img/icon-512.png": "0137744f79", "img/indianfig.webp": "6dc22c5e2d", "img/island.webp": "21bc0e1b78", "img/jackfruit.webp": "fc11cc1504", "img/kiwi.webp": "d63f602e00", "img/lemon.webp": "9396f52954", "img/mango.webp": "710643f94a", "img/map1-0.webp": "4484efde1f", "img/map1-1.webp": "6423a31d0d", "img/map1-2.webp": "e15f059009", "img/map1-3.webp": "c09ac3da5d", "img/map1-sky.webp": "b1c6b337c3", "img/map2-0.webp": "b65e348267", "img/map2-1.webp": "387e5e78e7", "img/map2-2.webp": "98b3cdcb56", "img/map2-sky.webp": "44288c6b04", "img/map3-0.webp": "8ebbfc543e", "img/map3-1.webp": "bfcdefd7a9", "img/map3-2.webp": "1746a13847", "img/map3-3.webp": "5a1d76aca1", "img/map3-sky.webp": "96ddb7d811", "img/map4-0.webp": "d1baff8c9d", "img/map4-1.webp": "8dbbd91fff", "img/map4-2.webp": "e7a6cef740", "img/map4-3.webp": "fdfa5c311a", "img/map4-sky.webp": "55bde54a83", "img/map5-0.webp": "4605e6dbc4", "img/map5-1.webp": "dc7c579e1b", "img/map5-2.webp": "5b3aa4e653", "img/map5-3.webp": "c72c1a43b1", "img/map5-sky.webp": "22dff246b9", "img/map6-0.webp": "9e95ebdf84", "img/map6-1.webp": "0a60df8d27", "img/map6-2.webp": "5eb86300d8", "img/map6-3.webp": "c41bb8f45d", "img/map6-sky.webp": "51e9f034ec", "img/moonlit.webp": "472fbfb08a", "img/nectarine.webp": "270d2d932d", "img/orange.webp": "2d66aea4aa", "img/pineapple.webp": "810d7858c6", "img/quince.webp": "7492490c92", "img/raspberry.webp": "feac27e147", "img/strawberry.webp": "a260cddcaa", "img/tangerine.webp": "4caf8b5b2d", "img/thumb1.webp": "21a5ac293c", "img/thumb2.webp": "5355fea277", "img/thumb3.webp": "248daebe16", "img/thumb4.webp": "2a5e19c2a3", "img/thumb5.webp": "5124588e59", "img/thumb6.webp": "016cdb9984", "img/ugli.webp": "9a9572f26d", "img/victoriaplum.webp": "77d1176a48", "img/watermelon.webp": "d15fdb2705", "img/ximenia.webp": "b33a1112ad", "img/yuzu.webp": "22afef39f5", "img/zucchini.webp": "ca21645c70"};
const CODES = 'fruitpath-code-' + STAMP, KEEP = 'fruitpath-media', LOOKS = 'fruitpath-looks-3';
const START = Object.keys(MEDIA).filter(f => !/^audio\/|^img\/map\d/.test(f) || f === 'audio/silence.mp3');      // what every player needs from the first minute
const home = self.registration.scope, full = f => new URL(f, home).href, keyOf = f => full(f) + '?h=' + MEDIA[f];
const sha = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await r.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10);

/* What an earlier version already downloaded is taken over, after checking that it is still the same file. */
async function inherit(keep) {
  for (const n of await caches.keys()) {
    if (!/^fruitpath-\d+$/.test(n)) continue; const old = await caches.open(n);
    for (const f in MEDIA) { if (await keep.match(keyOf(f))) continue; const r = await old.match(full(f)); if (r && await sha(r.clone()) === MEDIA[f]) await keep.put(keyOf(f), r); }
  }
}
async function get(f) {
  const keep = await caches.open(KEEP), had = await keep.match(keyOf(f)); if (had) return had;
  const r = await fetch(new Request(full(f), { cache: 'no-cache' })); if (r.status === 200) await keep.put(keyOf(f), r.clone()).catch(() => {}); return r;
}
self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(CODES)).addAll(CODE.map(f => new Request(f, { cache: 'reload' })));
  await inherit(await caches.open(KEEP)).catch(() => {});
  await Promise.all(START.map(f => get(f).catch(() => {})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (![CODES, KEEP, LOOKS].includes(n) && n.startsWith('fruitpath-')) await caches.delete(n);
  const keep = await caches.open(KEEP), now = new Set(Object.keys(MEDIA).map(keyOf)); for (const q of await keep.keys()) if (!now.has(q.url)) await keep.delete(q);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const f = u.href.startsWith(home) ? decodeURI(u.origin + u.pathname).slice(home.length) : '';
  if (MEDIA[f]) return e.respondWith(get(f));
  e.respondWith((async () => {
    const mine = await (await caches.open(CODES)).match(e.request, { ignoreSearch: true }); if (mine) return mine;
    const skin = /^img\/skins\//.test(f), looks = skin && await caches.open(LOOKS), had = looks && await looks.match(e.request, { ignoreSearch: true }); if (had) return had;
    const got = await fetch(e.request); if (looks && got.status === 200) looks.put(e.request, got.clone()).catch(() => {}); return got;    // collections are kept as they are first seen
  })());
});
