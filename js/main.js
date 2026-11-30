// Einstieg: Speicher öffnen, Oberfläche einhängen, Offline-Betrieb und Wetter-Abgleich starten.

import { openDb } from './core/db.js';
import { registerServiceWorker, checkForUpdate, requestPersistence, applyUpdate } from './core/pwa.js';
import { startWeatherSync } from './core/weather-sync.js';
import { on } from './core/bus.js';
import { show, toast } from './ui/app.js';
import './ui/start.js';
import './ui/ansitz.js';
import './ui/karte.js';
import './ui/zoom.js';               // Zwei-Finger-Zoom für alle Karten ([data-zoomrahmen])
import './ui/vollkarte.js';           // Karte im Vollbild, auch quer ([data-vollbild])
import './ui/auswertung.js';
import './ui/fische.js';
import './ui/planen.js';
import './seiten/Main.js';
import './seiten/Gewaesser.js';
import './seiten/Countdown.js';
import './seiten/Ansitz.js';
import './seiten/ChancenHeute.js';
import './seiten/Fang.js';
import './seiten/Rute.js';
import './seiten/RuteWieVorher.js';
import './seiten/Ruten.js';
import './seiten/RuteEinrichten.js';
import './seiten/Spot.js';
import './seiten/Futter.js';
import './seiten/Beenden.js';
import './seiten/Sprache.js';
import './seiten/Auswertung.js';
import './seiten/Logbuch.js';
import './seiten/Nachtragen.js';
import './seiten/Faenge.js';
import './seiten/Fische.js';
import './seiten/Kontext.js';
import './seiten/BissKarte.js';
import './seiten/Planen.js';
import './seiten/PlanRuten.js';
import './seiten/RutenTipp.js';
import './seiten/Beobachtung.js';
import './seiten/Beobachtungen.js';
import './seiten/Saison.js';
import './seiten/WetterZwilling.js';
import './seiten/WindSee.js';
import './seiten/KantenFinder.js';
import './seiten/Replay.js';
import './seiten/KrisiuLernt.js';
import './seiten/DeeperImport.js';
import './seiten/Krisiu.js';
import './seiten/Spiel.js';
import './seiten/Mitteilungen.js';
import './seiten/Mehr.js';
import './seiten/uebergang.js';
import { schnellLesen, schnellZiel, schnellDanach } from './ui/schnellstart.js';

/** Beim Öffnen der App kurz das Motto zeigen (einmal je App-Start; Tippen blendet es sofort aus). */
function motto() {
  try { if (sessionStorage.getItem('krisiu-motto')) return; sessionStorage.setItem('krisiu-motto', '1'); } catch (e) { return; }
  const m = document.createElement('div');
  m.className = 'motto'; m.setAttribute('role', 'img'); m.setAttribute('aria-label', 'Wie eine echte Session mit Christoph.');
  m.innerHTML = '<span class="motto-k">K<i></i></span><p>WIE EINE ECHTE SESSION<br><em>MIT CHRISTOPH.</em></p>';
  const weg = () => { m.classList.add('weg'); setTimeout(() => m.remove(), 450); };
  m.addEventListener('click', weg); setTimeout(weg, 2200);
  document.body.appendChild(m);
}

async function start() {
  const schnell = schnellLesen();   // Schnellstart vom App-Symbol: ohne Motto direkt zur Seite
  if (!schnell) motto();
  const root = document.getElementById('app');
  try {
    await openDb();
  } catch (err) {
    root.textContent = 'Der Speicher dieses Geräts ist hier nicht verfügbar (zum Beispiel im privaten Modus). Bitte die App normal im Browser öffnen.';
    return;
  }
  try { const S = await import('./core/seen.js'); await S.seenEinbauen(); await S.kartenEinbauen(); } catch (e) { /* App läuft auch ohne; nächster Start versucht es wieder */ }
  const rest = schnell ? await schnellZiel(schnell).catch(() => null) : null;
  window.addEventListener('hashchange', show);
  await show();
  if (rest) schnellDanach(rest).catch(() => {});
  import('./ui/laeuft.js').then(m => m.ansitzAnzeige()).catch(() => {});
  registerServiceWorker().then(checkForUpdate).then(async () => {
    // Service Worker wissen lassen, wo er die Texte der Mitteilungen abholt (z. B. nach einem Update)
    const M = await import('./core/mitteilungen.js');
    const server = await M.serverHolen(); if (server) M.swBescheid(server, await M.geraetId());
  }).catch(() => {});
  requestPersistence();
  startWeatherSync();
  // Neue Version: in den ersten Sekunden nach dem Öffnen gleich einspielen (noch nichts eingetippt) –
  // später nur Hinweis, damit nie mitten im Eintragen neu geladen wird.
  const geoeffnet = Date.now();
  on('pwa', d => {
    if (!(d && d.updateReady)) return;
    const tippt = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (Date.now() - geoeffnet < 15000 && !tippt && applyUpdate()) return;
    toast('Neue Version da – tippen zum Aktualisieren', { ms: 8000 });
  });
  // Zurück in die App: im Hintergrund nach einer neuen Version schauen (eingespielt wird beim nächsten Öffnen)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
  document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('.toast') && applyUpdate()) toast('Wird aktualisiert …'); });
}

start();
