"""Writes the file list into sw.js. Run it after every change to the game, before publishing: python3 tools/stamp.py
The code gets one stamp for all of it. Every picture and sound gets a stamp of its own, so an update downloads only what really changed."""
import hashlib, json, pathlib, re, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
subprocess.run(["node", str(root / "tools/check_levels.js")], check=True)      # no broken level, and none from 101 on without Linked Fruits, is ever published
subprocess.run(["node", str(root / "tools/check_security.js")], check=True)    # nor a secret, an open page policy, or a purse that can be filled by hand
FIRST = '421b850bdb'
sha = lambda b: hashlib.sha1(b).hexdigest()[:10]
code = ['index.html', 'privacy.html', 'manifest.json', 'css/game.css', 'vendor/gsap.min.js'] + sorted(f'js/{p.name}' for p in (root / 'js').glob('*.js'))
media = sorted(str(p.relative_to(root)) for d in ('img', 'audio', 'fonts') for p in (root / d).glob('*.*'))
for f in code + media: assert (root / f).is_file(), f
stamp = sha(b''.join((root / f).read_bytes() for f in code))
sw = root / 'sw.js'; s = sw.read_text()
s = re.sub(r"const STAMP = .*", f"const STAMP = '{stamp}';", s)
s = re.sub(r"const CODE = .*", "const CODE = " + json.dumps(['./'] + code) + ";", s)
s = re.sub(r"const MEDIA = .*", "const MEDIA = " + json.dumps({f: sha((root / f).read_bytes()) for f in media}) + ";", s)
looks = sha(b''.join(f.read_bytes() for f in sorted((root / 'img/skins').rglob('*.webp'))))      # repainted collections get a new store; '4' is the one that players already have
s = re.sub(r"LOOKS = '[^']*'", f"LOOKS = 'fruitpath-looks-{'4' if looks == FIRST else looks}'", s)
sw.write_text(s); print(stamp, len(code), 'code files,', len(media), 'pictures and sounds')
