/* Only for the simulator on GitHub (.github/workflows/ios.yml); it is never part of the app. */
(async () => {
  const say = (k, v) => console.log('PROBE ' + k + ': ' + JSON.stringify(v)), wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(6000);
  say('login kept in Keychain from last time', localStorage.getItem('fruitpath.session')); say('login outside the Keychain', Object.keys(localStorage).includes('fruitpath.session'));
  localStorage.setItem('fruitpath.session', '"probe"');
  say('screen', [innerWidth, innerHeight, getComputedStyle(document.documentElement).getPropertyValue('--top'), document.getElementById('app').clientHeight, scrollY]);
  /* A plain question without a name or a password: 405 means that the live server is up and accepts the app's address (403: it does not). Never try to log in from here. */
  await fetch('https://rpavqalhezlftcnnymyl.supabase.co/functions/v1/account').then(r => say('server', r.status), e => say('server', String(e)));
  say('reminders', [typeof Reminders, Reminders.on(), Reminders.mayAsk(), Reminders.peek().may]);
  /* Apple's own system keeps the reminders here, with a permission that needs no finger (see ios.yml). First start: 9 falls due while the app is closed, 8 in years.
     Second start: 8 must still wait and 9 must have been shown. */
  const LN = Capacitor.Plugins.LocalNotifications, list = async () => (await LN.getPending()).notifications.map(n => [n.id, n.body.slice(0, 12), n.schedule && n.schedule.on]), before = await list(); say('waiting at the start', before); say('shown while closed', (await LN.getDeliveredNotifications()).notifications.map(n => [n.id, n.title, n.body])); say('now', new Date().toString());
  if (!before.length) { const t = new Date(Date.now() + 90e3), at = (id, on) => LN.schedule({ notifications: [{ id, title: 'Fruit Path', body: 'probe', schedule: { on } }] }); say('allowed', await Reminders.set(true)); Reminders.played(); await Reminders.away(); await at(9, { year: t.getFullYear(), month: t.getMonth() + 1, day: t.getDate(), hour: t.getHours(), minute: t.getMinutes() }); await at(8, { year: 2031, month: 3, day: 9, hour: 10, minute: 0 }); say('clock', new Date().toString()); say('waiting now', await list()); await Reminders.here(); say('back in the game', await list()); }
  say('sound', [typeof AudioContext, navigator.audioSession && navigator.audioSession.type]); nativeBuzz(12); nativeBuzz([20, 40, 30]);
  document.querySelectorAll('[role=dialog]').forEach(d => { d.hidden = true; }); document.getElementById('play').click(); await wait(2500);
  const now = document.querySelector('.node.now'); say('map', !!now); if (now) now.click(); await wait(3000);
  say('tiles', [document.querySelectorAll('.tile').length, Math.round((document.querySelector('.tile') || document.body).getBoundingClientRect().width)]);
})();
addEventListener('error', e => console.log('PROBE error: ' + (e.message || (e.target && e.target.src))), true);
addEventListener('securitypolicyviolation', e => console.log('PROBE blocked: ' + e.violatedDirective + ' ' + e.blockedURI));
