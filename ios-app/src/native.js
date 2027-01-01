/* Runs first inside the iPhone app: storage, vibration, links and the opening screen. Then it starts the game's own files, which are all in the app. */
import { Preferences } from '@capacitor/preferences';
import { SecureStorage, KeychainAccess } from '@aparajita/capacitor-secure-storage';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Browser } from '@capacitor/browser';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { LocalNotifications } from '@capacitor/local-notifications';
import { makeStore, takeOver } from './store.js';
import { makeReminders } from './remind.js';

const quiet = p => p && p.catch && p.catch(() => {});
const vault = { get: (k, d) => SecureStorage.get(k, d), remove: k => SecureStorage.remove(k), set: (k, v) => SecureStorage.set(k, v, false, false, KeychainAccess.whenUnlockedThisDeviceOnly) };
const store = makeStore({ prefs: Preferences, vault });

self.nativeBuzz = ms => {
  if (Array.isArray(ms)) return void quiet(Haptics.notification({ type: ms.length === 3 && ms[0] === 25 ? NotificationType.Warning : NotificationType.Success }));
  quiet(Haptics.impact({ style: ms <= 12 ? ImpactStyle.Light : ms <= 20 ? ImpactStyle.Medium : ImpactStyle.Heavy }));
};
addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[target=_blank]'); if (!a) return;
  e.preventDefault(); quiet(Browser.open({ url: new URL(a.getAttribute('href'), PUBLIC_HOME).href, presentationStyle: 'popover' }));
}, true);
const reminders = self.Reminders = makeReminders({ plugin: LocalNotifications });
document.addEventListener('visibilitychange', () => { if (document.hidden) { reminders.away(); store.flush(); } else reminders.here(); });
addEventListener('pagehide', () => store.flush());

const start = () => Promise.all(GAME_FILES.map(src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = no; document.body.append(s); })));
(async () => {
  quiet(StatusBar.setStyle({ style: Style.Dark }));
  try { await store.wake(); } catch (e) { console.warn('the copy could not be read', e && e.message); }
  takeOver(store);                                                           // always: the login goes to the Keychain even when the copy of the progress cannot be read
  quiet(reminders.wake());
  try { await start(); } finally { requestAnimationFrame(() => setTimeout(() => quiet(SplashScreen.hide({ fadeOutDuration: 250 })), 60)); }
})();
