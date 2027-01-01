/* Only for the simulator on GitHub (.github/workflows/ios.yml); it is never part of the app. */
(async () => {
  const say = (k, v) => console.log('PROBE ' + k + ': ' + JSON.stringify(v)), wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(6000);
  say('login kept in Keychain from last time', localStorage.getItem('fruitpath.session')); say('login outside the Keychain', Object.keys(localStorage).includes('fruitpath.session'));
  localStorage.setItem('fruitpath.session', '"probe"');
  say('screen', [innerWidth, innerHeight, getComputedStyle(document.documentElement).getPropertyValue('--top'), document.getElementById('app').clientHeight, scrollY]);
  /* A plain question without a name or a password: 405 means that the live server is up and accepts the app's address (403: it does not). Never try to log in from here. */
  await fetch('https://rpavqalhezlftcnnymyl.supabase.co/functions/v1/account').then(r => say('server', r.status), e => say('server', String(e)));
  say('sound', [typeof AudioContext, navigator.audioSession && navigator.audioSession.type]); nativeBuzz(12); nativeBuzz([20, 40, 30]);
  document.querySelectorAll('[role=dialog]').forEach(d => { d.hidden = true; }); document.getElementById('play').click(); await wait(2500);
  const now = document.querySelector('.node.now'); say('map', !!now); if (now) now.click(); await wait(3000);
  say('tiles', [document.querySelectorAll('.tile').length, Math.round((document.querySelector('.tile') || document.body).getBoundingClientRect().width)]);
})();
addEventListener('error', e => console.log('PROBE error: ' + (e.message || (e.target && e.target.src))), true);
addEventListener('securitypolicyviolation', e => console.log('PROBE blocked: ' + e.violatedDirective + ' ' + e.blockedURI));
