/* All sound effects are synthesised here, so they start instantly and can change pitch. Each world has its own looping track. */
const Sound = (() => {
  let ctx, sfx, music, duck, voice, lines = null, speaking = null, playing = null, sounding = null, wanted = 'garden';
  const vol = { music: 0.5, sfx: 0.8, voice: 0.9, talk: true, mute: false };
  const LENGTH = { garden: 48 * 4 * 60 / 114, lagoon: 40 * 4 * 60 / 106, frost: 40 * 4 * 60 / 98, harvest: 48 * 4 * 60 / 116, moonlit: 32 * 4 * 60 / 84, cloud: 40 * 4 * 60 / 108, coral: 40 * 4 * 60 / 92 }, PAD = 0.25; // each file has a quarter second of overlap at both ends
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // major pentatonic, for rising combos

  /* iPhone: page sound counts as a ringtone, so the silent switch (or another app's sound) can mute all of it.
     Ask for media playback; where that is refused, a silent looping clip has the same effect. */
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let quiet = null, session = false;
  function claim() {
    if (!IOS && !Sound.forceIOS) return;
    try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; session = navigator.audioSession.type === 'playback'; } } catch (e) { /* not allowed here */ }
    if (session) return;
    if (!quiet) { quiet = new Audio('audio/silence.mp3'); quiet.loop = true; quiet.setAttribute('playsinline', ''); }
    if (vol.mute) quiet.pause(); else if (quiet.paused) { const p = quiet.play(); if (p) p.catch(() => {}); }
  }
  /* The sound engine can get stuck after a call, a video or a visit to another app. Every touch checks it, and a stuck one is replaced. */
  let mark = null, away = false, rebuilt = 0;
  function stuck() {
    if (!ctx) return false;
    if (ctx.state === 'closed' || (away && (IOS || Sound.forceIOS))) return true;
    const was = mark, now = performance.now();
    if (!was || now - was.at > 700) mark = { at: now, t: ctx.currentTime };
    return !!was && now - was.at > 700 && ctx.currentTime === was.t;
  }
  function reset() {
    const old = ctx; ctx = null; playing = sounding = null; speaking = null; lastAt = -99; mark = null; clearTimeout(queued); rebuilt++;
    try { old.close().catch(() => {}); } catch (e) { /* already gone */ }
  }

  function start() {
    claim(); if (stuck()) reset(); away = false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -12; limiter.connect(ctx.destination);
      sfx = ctx.createGain(); music = ctx.createGain(); duck = ctx.createGain(); voice = ctx.createGain();
      sfx.connect(limiter); music.connect(duck).connect(limiter); voice.connect(limiter);
      music.gain.value = 0; apply();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    loadTrack(); setTimeout(loadVoice, 1200);                                    // unpacking both at once is felt on the first touch
  }
  /* Loads the wanted track, then fades from the old one. Only one decoded track is kept in memory. */
  /* The files hold next to nothing above 16 kHz, so decoding at 32 kHz sounds the same and takes a third less memory. */
  function decode(b) {
    let c = ctx; try { c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 32000); } catch (e) { /* the player's own rate, then */ }
    return new Promise((ok, no) => c.decodeAudioData(b, ok, no));
  }
  function loadTrack() {
    if (!ctx || (playing && playing.name === wanted)) return;
    const name = wanted; if (sounding && sounding.name === name) { playing = sounding; return; } const me = playing = { name };      // sounding: what is heard, while the next one is still on its way
    fetch('audio/' + name + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(decode).then(buffer => {
        if (playing !== me) return;
        const t = ctx.currentTime; me.src = ctx.createBufferSource(); me.gain = ctx.createGain(); me.src.buffer = buffer; me.src.loop = true;
        me.src.loopStart = PAD; me.src.loopEnd = PAD + LENGTH[name];
        me.gain.gain.setValueAtTime(0, t); me.gain.gain.linearRampToValueAtTime(1, t + 1.2);
        me.src.connect(me.gain).connect(music); me.src.start(0, PAD); fade(sounding); sounding = me;
      }).catch(() => { if (playing !== me) return; playing = null; fade(sounding); sounding = null; });
  }
  function fade(o) { if (!o || !o.src) return; const t = ctx.currentTime; o.gain.gain.cancelScheduledValues(t); o.gain.gain.setValueAtTime(o.gain.gain.value, t); o.gain.gain.linearRampToValueAtTime(0, t + 1.2); o.src.stop(t + 1.3); o.src = null; }
  const track = name => { wanted = name; if (ctx) loadTrack(); };
  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    sfx.gain.setTargetAtTime(vol.mute ? 0 : vol.sfx, t, 0.02);
    music.gain.setTargetAtTime(vol.mute ? 0 : vol.music * 0.7, t, 0.15);
    voice.gain.setTargetAtTime(vol.mute || !vol.talk ? 0 : vol.voice, t, 0.02);
  }
  /* ---- announcer: one recorded line at a time, never the same one twice in a row ---- */
  let voiceLoading = false, lastAt = -99, recent = [], queued = 0, turn = '';
  const said = [];
  function loadVoice() {
    if (voiceLoading || typeof VOICE === 'undefined' || !VOICE.file) return; voiceLoading = true;
    fetch(VOICE.file).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(decode).then(b => { lines = b; }).catch(() => { voiceLoading = false; });
  }
  /* Speaks a line of the group. In play, a line is skipped when another was just heard; `must` lines wait for their turn. */
  function say(group, { delay = 0.25, must = false } = {}) {
    clearTimeout(queued); if (!lines && ctx) loadVoice();                          // the first try may have met a bad connection
    if (!lines || !ctx || ctx.state !== 'running' || vol.mute || !vol.talk || vol.voice <= 0) return false;
    const now = ctx.currentTime, left = speaking ? speaking.end - now : 0;
    if (!must && (left > 0 || now - lastAt < 6)) return false;
    turn = group;
    if (left > 0) { queued = setTimeout(() => say(group, { delay: 0.1, must }), left * 1000 + 120); return true; }
    const all = VOICE.groups[group], fresh = all.filter(i => !recent.includes(i)), from = fresh.length ? fresh : all.filter(i => i !== recent[0] || all.length === 1);
    const i = from[Math.floor(Math.random() * from.length)], [at, len] = VOICE.lines[i], t = now + delay, s = ctx.createBufferSource(), me = speaking = { s, end: t + len + 0.1 };
    s.buffer = lines; s.connect(voice); s.start(t, at, len + 0.12); lastAt = t + len; recent = [i, ...recent].slice(0, 4); said.push({ group, i, line: VOICE.text[i], start: t, end: me.end });
    duck.gain.cancelScheduledValues(now); duck.gain.setTargetAtTime(0.4, t - 0.05, 0.06); duck.gain.setTargetAtTime(1, t + len, 0.3);   // the music steps back while he speaks
    s.onended = () => { if (speaking === me) speaking = null; };
    return true;
  }
  /* Another level opens: he falls silent, except when he is praising the level that was just finished. That line is always heard to its end. */
  function hush() { if (/^done/.test(turn)) return; clearTimeout(queued); if (!speaking) return; try { speaking.s.stop(); } catch (e) { /* not started */ } speaking = null; const t = ctx.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(1, t, 0.1); }
  const set = v => { Object.assign(vol, v); apply(); };
  const ready = () => ctx && ctx.state === 'running' && !vol.mute && vol.sfx > 0;

  function tone(f0, f1, dur, gain, { type = 'sine', at = 0, attack = 0.004, to = sfx } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(to); o.start(t); o.stop(t + dur + 0.02);
  }
  let noiseBuffer;
  function noise(dur, gain, f0, f1, { at = 0, q = 1, type = 'bandpass', attack = 0.004 } = {}) {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuffer; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const bell = (f, at, gain = 0.16, dur = 0.7) => { tone(f, f, dur, gain, { at }); tone(f * 2.76, f * 2.76, dur * 0.4, gain * 0.25, { at }); };
  const note = (n, base = 523.25) => base * 2 ** (n / 12);
  const step = i => SCALE[Math.min(i, SCALE.length - 1)];

  const play = {
    pop(combo = 0) {                                    // soap bubble: a quick upward blip with a tiny wet click
      const k = 2 ** (step(combo) / 12);
      tone(330 * k, 1050 * k, 0.11, 0.55, { attack: 0.002 });
      noise(0.03, 0.18, 2600, 5200, { q: 0.8, attack: 0.001 });
      if (combo) tone(660 * k, 1320 * k, 0.16, 0.12, { type: 'triangle', at: 0.03 });
    },
    pick() { tone(520, 700, 0.05, 0.14); },
    error() { tone(230, 170, 0.16, 0.26, { type: 'triangle' }); tone(190, 140, 0.2, 0.22, { type: 'triangle', at: 0.09 }); },
    undo() { noise(0.26, 0.2, 2400, 420, { q: 1.4, attack: 0.05 }); tone(760, 330, 0.2, 0.12); },
    click() { tone(720, 480, 0.055, 0.26, { attack: 0.001 }); noise(0.018, 0.1, 3200, 2400, { attack: 0.001 }); },
    hint() { [0, 4, 7].forEach((n, i) => bell(note(n, 784), i * 0.08, 0.1, 0.5)); },
    glow(i) { bell(note(step(i)), 0, 0.14, 0.5); tone(note(step(i)) / 2, note(step(i)), 0.09, 0.2); },
    win() {
      [0, 4, 7, 12].forEach((n, i) => { tone(note(n), note(n), 0.28, 0.17, { type: 'triangle', at: i * 0.11 }); bell(note(n + 12), i * 0.11, 0.06); });
      [0, 4, 7, 12, 16].forEach(n => tone(note(n), note(n), 1.1, 0.085, { type: 'triangle', at: 0.48, attack: 0.02 }));
    },
    star(i) { bell(note([7, 12, 16][i]), 0, 0.22, 0.8); noise(0.25, 0.05, 5000, 9000, { q: 2, attack: 0.02 }); tone(note([7, 12, 16][i]) / 2, note([7, 12, 16][i]), 0.1, 0.24); },
    swish(i, at = 0) { const up = 1 + i * 0.12; noise(0.3, 0.3, 420 * up, 3000 * up, { q: 0.8, attack: 0.1, at }); tone(240 * up, 620 * up, 0.2, 0.045, { attack: 0.06, at }); },      // one fruit through the air
    whoosh() { noise(0.42, 0.34, 260, 3400, { q: 0.7, attack: 0.15 }); noise(0.4, 0.2, 3600, 420, { q: 0.8, at: 0.24, attack: 0.07 }); tone(180, 620, 0.3, 0.07, { attack: 0.1 }); },
    portal() { noise(0.3, 0.07, 600, 5200); [0, 7, 12, 19, 24].forEach((n, i) => bell(note(n), i * 0.055, 0.07, 0.45)); },
    blaze() { noise(0.7, 0.22, 300, 2600, { q: 0.8, attack: 0.12 }); [-12, -5, 0, 3].forEach((n, i) => tone(note(n, 261.6), note(n, 261.6), 0.5, 0.13, { type: 'triangle', at: 0.16 + i * 0.07 })); },
    link() { noise(0.05, 0.1, 2500, 7000); noise(0.05, 0.08, 3000, 8000, { at: 0.09 }); [12, 19, 24].forEach((n, i) => bell(note(n), 0.08 + i * 0.06, 0.08, 0.5)); },
    sparkle() { [12, 16, 19, 24, 28, 31, 36].forEach((n, i) => bell(note(n), i * 0.055, 0.075, 0.6)); noise(0.7, 0.045, 5200, 11000, { q: 1.5, attack: 0.15 }); },
    coin(i = 0) { const f = note(step(i) + 12, 659.25); tone(f, f, 0.07, 0.13, { type: 'square' }); tone(f * 1.335, f * 1.335, 0.34, 0.12, { type: 'square', at: 0.07 }); bell(f * 2, 0.07, 0.05, 0.4); },
    buy() {                                             // a till: the drawer, the bell, then a rising run of coins
      noise(0.09, 0.3, 900, 2600, { q: 0.9, attack: 0.002 }); tone(180, 120, 0.12, 0.3, { type: 'triangle' });
      bell(note(24), 0.12, 0.2, 1); bell(note(28), 0.2, 0.16, 1.1); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => bell(note(n + 12), 0.36 + i * 0.07, 0.1, 0.6));
      [0, 4, 7, 12].forEach(n => tone(note(n), note(n), 1.3, 0.08, { type: 'triangle', at: 0.86, attack: 0.02 })); noise(0.8, 0.05, 5200, 11000, { q: 1.5, at: 0.7, attack: 0.15 });
    },
    world() {
      noise(1.7, 0.1, 300, 7000, { q: 1.2, attack: 1 });
      [0, 7, 12, 16, 19, 24, 28, 31, 36, 40].forEach((n, i) => bell(note(n, 392), 0.2 + i * 0.13, 0.11, 1.2));
      [0, 4, 7, 11, 14].forEach(n => tone(note(n, 261.6), note(n, 261.6), 2.6, 0.07, { type: 'triangle', at: 1.5, attack: 0.25 }));
    },
  };
  const out = { start, set, track, say, hush, said, now: () => ({ rebuilt, time: ctx && ctx.currentTime, voice: voice && voice.gain.value, lines: !!lines, duck: duck && duck.gain.value, track: playing && playing.name, running: !!(playing && playing.src), state: ctx && ctx.state, music: music && music.gain.value, sfx: sfx && sfx.gain.value }), vol, suspend: () => { away = true; if (quiet) quiet.pause(); return ctx && ctx.suspend().catch(() => {}); }, resume: () => ctx && ctx.resume().catch(() => {}) };
  for (const k in play) out[k] = (...a) => { if (ready()) try { play[k](...a); } catch (e) { /* sound is never essential */ } };
  return out;
})();
