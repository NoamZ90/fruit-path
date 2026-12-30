/* Keeps the game on the phone, so that it opens at once and also without a connection.
   The three lists are written by tools/stamp.py; run it before publishing.
   Code is replaced as one set with every update. Pictures and sounds are kept from update to update, each until it changes itself.
   The maps and music of a world are fetched when the player gets there (game.js asks for the next world a little earlier), so new worlds never slow down the start. */
const STAMP = '3dbe579fae';
const CODE = ["./", "index.html", "privacy.html", "manifest.json", "css/game.css", "vendor/gsap.min.js", "js/audio.js", "js/engine.js", "js/fx.js", "js/game.js", "js/levels.js", "js/online.js", "js/players.js", "js/purse.js", "js/voice.js", "js/worlds.js"];
const MEDIA = {"audio/announcer.mp3": "7b0dd7f3a3", "audio/cloud.mp3": "feacdc9200", "audio/frost.mp3": "d65d06430a", "audio/garden.mp3": "c70daa43a6", "audio/harvest.mp3": "b9f8ba718b", "audio/lagoon.mp3": "c8eeaff790", "audio/moonlit.mp3": "93ff1cc0fb", "audio/silence.mp3": "35768590c1", "fonts/baloo.woff2": "339b3f4abc", "fonts/titan.woff2": "e310aab4b9", "img/apple.webp": "b46f39a511", "img/banana.webp": "dc44342123", "img/chain0-bar.webp": "f0e41ffa16", "img/chain0-ring.webp": "dee5810c91", "img/chain0.webp": "eab02bf431", "img/chain1-bar.webp": "4d1ed4000c", "img/chain1-ring.webp": "9bec1ba4da", "img/chain1.webp": "c66f2509e6", "img/chain2-bar.webp": "9fe4a32fb1", "img/chain2-ring.webp": "ff7269151a", "img/chain2.webp": "58d8309a3d", "img/chain3-bar.webp": "e60750ef9f", "img/chain3-ring.webp": "0053d30a3a", "img/chain3.webp": "036c2e37c5", "img/chain4-bar.webp": "e438e7c903", "img/chain4-ring.webp": "e5606d1cad", "img/chain4.webp": "411519044c", "img/chain5-bar.webp": "c1ec8f93ce", "img/chain5-ring.webp": "114556be53", "img/chain5.webp": "f1aef4c95c", "img/cherry.webp": "a6927e6154", "img/cloud.webp": "db4bdae8f9", "img/dragonfruit.webp": "746790a10a", "img/elderberry.webp": "4e44c6917e", "img/fig.webp": "60a82d5d6c", "img/frost.webp": "8d7ead120a", "img/garden.webp": "9febb48d7a", "img/gate0-glow.webp": "839287ce4c", "img/gate0.webp": "3bb95e7aa5", "img/gate1-glow.webp": "40add5f794", "img/gate1.webp": "58118d09d2", "img/gate2-glow.webp": "60af7e6c87", "img/gate2.webp": "2dd02d784f", "img/grapes.webp": "cb2f8adccc", "img/harvest.webp": "4468b520e5", "img/honeydew.webp": "55f5de9416", "img/icon-180.png": "1c3c02a973", "img/icon-192.png": "4bdadd62ea", "img/icon-512.png": "66a1038d63", "img/indianfig.webp": "b0a79f32aa", "img/island.webp": "d2aad6f6df", "img/jackfruit.webp": "998afa32a8", "img/kiwi.webp": "0c56c8d1b5", "img/lemon.webp": "031f283b9e", "img/mango.webp": "1963fa010e", "img/map1-0.webp": "b3d7a54be8", "img/map1-1.webp": "60e028c033", "img/map1-2.webp": "197cc9f49b", "img/map1-3.webp": "94449071ad", "img/map1-l1a.webp": "a900eff585", "img/map1-l1b.webp": "ad65f96da2", "img/map1-lily1a.webp": "75dca749e5", "img/map1-lily1b.webp": "a6363503fa", "img/map1-sky.webp": "4f70d84038", "img/map2-0.webp": "4ca22634c1", "img/map2-1.webp": "3ed406f09d", "img/map2-2.webp": "72ed043eeb", "img/map2-3.webp": "5dcc719de1", "img/map2-boat.webp": "ad9502540d", "img/map2-sky.webp": "49caae5e8e", "img/map3-0.webp": "467dcc0855", "img/map3-1.webp": "0a1762fc17", "img/map3-2.webp": "80ce28dda2", "img/map3-3.webp": "5f7e563a04", "img/map3-l3a.webp": "5fc4bd143e", "img/map3-l3b.webp": "0db35efb39", "img/map3-sky.webp": "44022579e7", "img/map4-0.webp": "a4ed550021", "img/map4-1.webp": "bdf4102d8a", "img/map4-2.webp": "d735a48eee", "img/map4-3.webp": "557f000c45", "img/map4-l4a.webp": "329de01f47", "img/map4-l4b.webp": "344da75821", "img/map4-mill4.webp": "f5b8ee9ecd", "img/map4-sky.webp": "fac8604e19", "img/map4-water.webp": "1f17e65e7f", "img/map4-wheel.webp": "faf7c5898a", "img/map4-wheelback.webp": "91c7ea577d", "img/map5-0.webp": "3e1b7ed368", "img/map5-1.webp": "91987f040e", "img/map5-2.webp": "e44be7b9e0", "img/map5-3.webp": "c4cc8af847", "img/map5-l5a.webp": "d457bb9d2c", "img/map5-l5b.webp": "bebf1870f5", "img/map5-lily5a.webp": "43a8bfdc92", "img/map5-lily5b.webp": "ba7ecb7231", "img/map5-sky.webp": "a36a4c7733", "img/map6-0.webp": "27ae3d4c9d", "img/map6-1.webp": "47a7617818", "img/map6-2.webp": "6d385847ba", "img/map6-3.webp": "45c91f24c2", "img/map6-balloon.webp": "f19b5c5f9e", "img/map6-kite1.webp": "65ec6175ba", "img/map6-kite2.webp": "ddb9e34f5e", "img/map6-mill6.webp": "d3bbec723e", "img/map6-sky.webp": "e29f1ee7a3", "img/moonlit.webp": "becac983a5", "img/nectarine.webp": "ccbf7656d5", "img/orange.webp": "b4cdc8da00", "img/pineapple.webp": "923e923ae8", "img/quince.webp": "8caa2c39c6", "img/raspberry.webp": "e762942809", "img/rush0.webp": "d089a023ae", "img/rush1.webp": "3f24396c6b", "img/rush2.webp": "de157fa21d", "img/rush3.webp": "b63cb2d6b4", "img/rush4.webp": "4f10ca32f0", "img/rush5.webp": "ad68fbfbb4", "img/strawberry.webp": "d915f552ba", "img/tangerine.webp": "cd3183f45e", "img/thorns.webp": "9934023f5e", "img/thumb1.webp": "fdfb563a6a", "img/thumb2.webp": "1643e2b282", "img/thumb3.webp": "ecd2475166", "img/thumb4.webp": "493fa602c0", "img/thumb5.webp": "0da8994d17", "img/thumb6.webp": "d8903b5da5", "img/ugli.webp": "ac3991a37b", "img/victoriaplum.webp": "71be185b24", "img/watermelon.webp": "54c14dbffa", "img/ximenia.webp": "c1de2e3673", "img/yuzu.webp": "e9c2733a9b", "img/zucchini.webp": "18ba8d0ce1"};
const CODES = 'fruitpath-code-' + STAMP, KEEP = 'fruitpath-media', LOOKS = 'fruitpath-looks-4';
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
