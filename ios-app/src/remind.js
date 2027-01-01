/* Reminders to come back. The iPhone keeps and shows them itself, also when the app is closed and without a connection, so no server and no key is involved and
   nothing about them leaves the phone. One reminder is waiting at most, and one is shown at most for each time the player was away.
   `plugin` is Capacitor's LocalNotifications and `box` the game's storage, both handed in so that this can be tested without a phone (tools/remind.test.mjs). */
export const KEY = 'fruitpath.remind', AFTER = 6 * 3600e3, MORNING = 10, NIGHT = 22, ID = 1;
export const TEXTS = ['🍎 Your fruits are waiting for you to show them the way!', '🍓 Hey, it’s been a while! The fruits miss you.', '🍊 The path is waiting. Ready for one more level?', '🍇 The fruits are ready for your next adventure!'];

/* When to call: six hours after `last`; not before `soonest`; and what falls between 22:00 and 10:00 waits for 10:00. All on the phone's own clock. */
export function due(last, soonest = 0) {
  const t = new Date(Math.max(last + AFTER, soonest)); if (t.getSeconds() || t.getMilliseconds()) t.setTime(Math.ceil(t.getTime() / 60e3) * 60e3);      // whole minutes first: 21:59 and a bit is 22:00
  const h = t.getHours(), night = h >= NIGHT || h < MORNING; if (night) { if (h >= NIGHT) t.setDate(t.getDate() + 1); t.setHours(MORNING, 0, 0, 0); }
  return { t, morning: night };
}
const wall = t => ({ year: t.getFullYear(), month: t.getMonth() + 1, day: t.getDate(), hour: t.getHours(), minute: t.getMinutes() }), moment = w => new Date(w.year, w.month - 1, w.day, w.hour, w.minute).getTime();

export function makeReminders({ plugin, box = localStorage, now = () => Date.now() }) {
  /* asked: the question was put once. on: the player wants them. last: the last move. sent: the `last` for which one was shown already. at: the one that is waiting, and `of` the move that it is about. */
  let s = { asked: false, on: false, last: 0, sent: 0, at: null, of: 0, turn: 0 }, may = 'unknown', played = false, planned = 0, line = Promise.resolve();
  const keep = () => { try { box.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ } };
  const queue = job => (line = line.then(job).catch(e => console.warn('reminders', e && e.message)));      // one after the other, and a failure never reaches the game
  const look = async () => { may = (await plugin.checkPermissions()).display; }, clear = () => plugin.cancel({ notifications: [{ id: ID }] });
  const passed = () => { if (s.at && now() >= moment(s.at)) { s.sent = s.of || s.last; s.at = null; s.turn = (s.turn + 1) % 300; keep(); } };
  const on = () => s.on && may === 'granted';
  /* The time is given as a date on the wall, not as a moment: after a flight or a change of the clock 20:00 is still 20:00, and never the middle of the night. */
  async function plan(away) {
    passed(); if (!on() || !s.last || s.sent === s.last) return;
    if (s.last > now()) s.last = now();                                      // the clock was set back
    const of = s.last, { t, morning } = due(of, away && !played ? now() + 3600e3 : 0), i = morning ? 0 : 1 + s.turn % (TEXTS.length - 1);      // who came back and only looked is left alone for an hour at least
    await plugin.schedule({ notifications: [{ id: ID, title: 'Fruit Path', body: TEXTS[i], schedule: { on: wall(t) } }] }); s.at = wall(t); s.of = of; planned = now(); keep();
  }
  return {
    /* the app was opened, or came back to the front: the player is here, so nothing waits any more */
    here: () => queue(async () => { passed(); played = false; await look(); if (s.at) { s.at = null; keep(); } await clear(); if (plugin.removeAllDeliveredNotifications) await plugin.removeAllDeliveredNotifications(); }),
    /* every move on the board. Planned at once too, once a minute, in case the app is closed in a way that it cannot notice */
    played() { s.last = now(); played = true; if (on() && now() - planned > 60e3) { planned = now(); queue(() => plan()); } },
    away: () => { keep(); return queue(() => plan(true)); },
    on, mayAsk: () => !s.asked && !s.on && may !== 'denied' && may !== 'unknown',
    no: async () => { s.asked = true; keep(); },
    async set(want) { s.asked = true; keep(); await queue(async () => { if (!want) { s.on = false; s.at = null; keep(); return clear(); } may = (await plugin.requestPermissions()).display; s.on = may === 'granted'; keep(); if (s.on) await plan(); }); return on(); },
    async wake() { try { s = Object.assign(s, JSON.parse(box.getItem(KEY)) || {}); } catch (e) { /* damaged: start anew */ } return this.here(); },
    settled: () => line, peek: () => ({ ...s, may }),
  };
}
