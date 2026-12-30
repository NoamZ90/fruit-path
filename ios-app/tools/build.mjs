/* Copies the game into www/ for the iPhone app. The game's own files are not touched. Every change below must fit exactly once; if the game changes so that
   one no longer fits, the build stops instead of shipping something half right. */
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = join(dirname(fileURLToPath(import.meta.url)), '..'), game = join(here, '..'), www = join(here, 'www');
const swap = (s, from, to, what) => { const n = typeof from === 'string' ? s.split(from).length - 1 : (s.match(new RegExp(from.source, 'g' + from.flags)) || []).length; if (n !== 1) throw new Error(`${what}: found ${n} times, expected 1`); return s.replace(from, typeof to === 'string' ? () => to : to); };
const edit = async (f, ...steps) => { let s = await readFile(join(game, f), 'utf8'); for (const [from, to, what] of steps) s = swap(s, from, to, `${f}: ${what}`); await writeFile(join(www, f), s); return s; };

await rm(www, { recursive: true, force: true }); await mkdir(www);
for (const d of ['audio', 'css', 'fonts', 'img', 'js', 'vendor']) await cp(join(game, d), join(www, d), { recursive: true });
await cp(join(game, 'LICENSES.txt'), join(www, 'LICENSES.txt'));
for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png']) await rm(join(www, 'img', f));

const page = await readFile(join(game, 'index.html'), 'utf8'), files = [...page.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
if (files.length < 11) throw new Error('index.html: some of the game files are missing');
await edit('index.html',
  [/<!-- defer:[^\n]*-->\n(?:<script defer src="[^"]+"><\/script>\s*)+/, '<script defer src="js/native.js"></script>\n', 'game scripts'],
  [/<link rel="manifest"[\s\S]*?<link rel="icon"[^>]*>\n/, '', 'web icons'],
  [/<meta name="apple-mobile-web-app-capable"[\s\S]*?black-translucent">\n/, '', 'home screen tags'],
  ["manifest-src 'self'; worker-src 'self'; ", '', 'service worker permission'],
  ['      <div class="shareRow"><claude-share></claude-share></div>\n', '', 'share button of another host'],
  ["viewport-fit=cover", 'maximum-scale=1,user-scalable=no,viewport-fit=cover', 'viewport'],      // an app does not zoom; the web page does
);
await edit('js/online.js', [/const on = [^\n]*;\n/, 'const on = true;\n', 'where accounts work']);
await edit('js/players.js',
  [/    if \(!self\.claude[\s\S]*?this device only \*\/ \}\n/, '', 'storage of another host'],
  [/needsMail: \(\) => [^\n]*?,(?=\s*\/\/)/, 'needsMail: () => false,', 'asking for an e-mail'],
);
await edit('js/game.js',
  [/\/\* A new version is fetched in the background[\s\S]*?setInterval\(swap, 1500, false\);\n\}\n/, '', 'self-update'],
  [/self\.FruitPath = \{[^\n]*\};\n/, '', 'test handle'],
  [' The e-mail is only for getting back in if you forget your password.', '', 'e-mail note'],
  [/function fetchAhead\(\) \{\n[\s\S]*?\n\}\n/, 'function fetchAhead() {}\n', 'early download'],
);
/* Getting back in by e-mail does not exist yet, so the app does not ask for an e-mail at all. Take these lines out once it works. */
const css = join(www, 'css/game.css'); await writeFile(css, await readFile(css, 'utf8') + '\n#mailRow,#changeMail{display:none!important}\n');
await build({ entryPoints: [join(here, 'src/native.js')], outfile: join(www, 'js/native.js'), bundle: true, format: 'iife', target: 'safari15', minify: true, legalComments: 'none', define: { GAME_FILES: JSON.stringify(files), PUBLIC_HOME: '"https://noamz90.github.io/fruit-path/"' } });

for (const f of ['index.html', ...(await readdir(join(www, 'js'))).map(f => 'js/' + f)]) {
  const s = await readFile(join(www, f), 'utf8');
  for (const bad of [/self\.claude|claude\.use|claude-share/, /serviceWorker/, /[?&]\]?offline/, /self\.FruitPath/, /\beval\(/, /<script[^>]+https?:/]) if (f !== 'js/native.js' && bad.test(s)) throw new Error(`${f} still contains ${bad}`);
}
console.log('www ready:', files.length, 'game files');
