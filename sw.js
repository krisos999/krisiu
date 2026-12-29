// Service Worker: hält die App-Dateien auf dem Gerät vor, damit sie ohne Netz startet.
// Bei jeder Veröffentlichung VERSION erhöhen (gleich wie APP_VERSION in js/core/version.js)
// und neue Dateien in SHELL eintragen. Sonst bekommen installierte Geräte die Änderung nicht.

const VERSION = '0.64.0';
const CACHE = 'fangbuch-' + VERSION;
const FONTS = 'schrift-1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './bilder/0004afd187b40af36d6134149a1b594b.jpg',
  './bilder/00e0cf2751710fe1e383a604c2214f1b.jpg',
  './bilder/0d411900a556a57717da744db5b3a719.jpg',
  './bilder/3300474800a39c9b191e6e5c45d41407.jpg',
  './bilder/3e5f7219e7bfd507c1a9f307ef13e7c3.jpg',
  './bilder/48a6716d246ac1137ada6dc253adaf9b.jpg',
  './bilder/51673d9fe4a98ae2676431776d6acb73.jpg',
  './bilder/5388893efcb256fc8ecd7de0b5f3ede1.jpg',
  './bilder/5caae0a988312754168c867dedc2b12a.jpg',
  './bilder/6a8ce50c4049fbb8f865156110b851a7.jpg',
  './bilder/23e4b4207d90963c399a0bd5782aafbc.jpg',
  './bilder/7a040051dacf459ed0355b830ebe4ed8.jpg',
  './bilder/8485a549684280640f6cc809dc19e4db.jpg',
  './bilder/9592e844d4ae503cf0fe35160a86f22c.jpg',
  './bilder/c91c39abc406173eaca23d5995ee2ae0.jpg',
  './bilder/d78cea01fe5e217be406bbf67649435d.jpg',
  './bilder/e3d64bf0140d0e81ffc156a43c5f9f1c.jpg',
  './bilder/e42cd919e0310279cf7dccadeeb4b2c3.jpg',
  './bilder/f1d12801760975c3b5b0eebf984d4453.jpg',
  './css/app.css',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/schnell-angeln.png',
  './icons/schnell-chancen.png',
  './icons/schnell-fang.png',
  './icons/schnell-fehlbiss.png',
  './js/main.js',
  './js/core/astro.js',
  './js/core/backup.js',
  './js/core/bootlive.js',
  './js/core/bus.js',
  './js/core/db.js',
  './js/core/futter.js',
  './js/core/geo.js',
  './js/core/karte.js',
  './js/core/karte3d.js',
  './js/core/krisiu-knoepfe.js',
  './js/core/krisiu-texte.js',
  './js/core/mitteilungen.js',
  './js/core/photos.js',
  './js/core/plaene.js',
  './js/core/platz.js',
  './js/core/pwa.js',
  './js/core/repo.js',
  './js/core/seen.js',
  './js/core/startdatei.js',
  './js/core/util.js',
  './js/core/version.js',
  './js/core/weather-sync.js',
  './js/core/weather.js',
  './js/dc/laufzeit.js',
  './js/seiten/Ansitz.js',
  './js/seiten/Auswertung.js',
  './js/seiten/AuswertungGesamt.js',
  './js/seiten/Beenden.js',
  './js/seiten/Beobachtung.js',
  './js/seiten/Beobachtungen.js',
  './js/seiten/BissKarte.js',
  './js/seiten/BootPlaetze.js',
  './js/seiten/ChancenHeute.js',
  './js/seiten/Countdown.js',
  './js/seiten/DeeperImport.js',
  './js/seiten/Faenge.js',
  './js/seiten/Fang.js',
  './js/seiten/FischNachtragen.js',
  './js/seiten/Fische.js',
  './js/seiten/Futter.js',
  './js/seiten/Futterplatz.js',
  './js/seiten/Gewaesser.js',
  './js/seiten/KantenFinder.js',
  './js/seiten/Kontext.js',
  './js/seiten/Krisiu.js',
  './js/seiten/KrisiuLernt.js',
  './js/seiten/Logbuch.js',
  './js/seiten/Main.js',
  './js/seiten/Mehr.js',
  './js/seiten/Mitteilungen.js',
  './js/seiten/Nachtragen.js',
  './js/seiten/Planen.js',
  './js/seiten/Replay.js',
  './js/seiten/Rute.js',
  './js/seiten/RuteEinrichten.js',
  './js/seiten/Ruten.js',
  './js/seiten/RutenTipp.js',
  './js/seiten/Saison.js',
  './js/seiten/Spiel.js',
  './js/seiten/Spot.js',
  './js/seiten/Sprache.js',
  './js/seiten/WetterZwilling.js',
  './js/seiten/WindSee.js',
  './js/seiten/basis.js',
  './js/seiten/fangfluss.js',
  './js/seiten/gemeinsam.js',
  './js/seiten/rutenkarte.js',
  './js/seiten/uebergang.js',
  './js/seiten/ufer.js',
  './js/seiten/verlauf.js',
  './js/seiten/wetter.js',
  './js/ui/analyse.js',
  './js/ui/ansitz.js',
  './js/ui/app.js',
  './js/ui/auswertung.js',
  './js/ui/beobachtung.js',
  './js/ui/daten.js',
  './js/ui/diagnose.js',
  './js/ui/diagramm.js',
  './js/ui/farben.js',
  './js/ui/fische.js',
  './js/ui/ansitzlive.js',
  './js/ui/fotowetter.js',
  './js/ui/halten.js',
  './js/ui/karte.js',
  './js/ui/laeuft.js',
  './js/ui/lernen.js',
  './js/ui/lernstand.js',
  './js/ui/planen.js',
  './js/ui/rutentipp.js',
  './js/ui/schnellstart.js',
  './js/ui/seefoto.js',
  './js/ui/start.js',
  './js/ui/symbole.js',
  './js/ui/vollkarte.js',
  './js/ui/wettergrafik.js',
  './js/ui/zoom.js',
  './js/vorlagen/Ansitz.js',
  './js/vorlagen/Assistent.js',
  './js/vorlagen/Auswertung.js',
  './js/vorlagen/AuswertungGesamt.js',
  './js/vorlagen/AuswertungGesamt.logik.js',
  './js/vorlagen/Beenden.js',
  './js/vorlagen/BeendenZeit.js',
  './js/vorlagen/BeendenZeit.logik.js',
  './js/vorlagen/Beobachtung.js',
  './js/vorlagen/Beobachtung.logik.js',
  './js/vorlagen/Beobachtungen.js',
  './js/vorlagen/Beobachtungen.logik.js',
  './js/vorlagen/BissKarte.js',
  './js/vorlagen/ChancenHeute.js',
  './js/vorlagen/Countdown.js',
  './js/vorlagen/Countdown.logik.js',
  './js/vorlagen/DeeperImport.js',
  './js/vorlagen/DeeperImport.logik.js',
  './js/vorlagen/Erweitert.js',
  './js/vorlagen/Erweitert.logik.js',
  './js/vorlagen/Faenge.js',
  './js/vorlagen/Fang.js',
  './js/vorlagen/Fang.logik.js',
  './js/vorlagen/FangKarte.js',
  './js/vorlagen/FangKarte.logik.js',
  './js/vorlagen/FischNachtragen.js',
  './js/vorlagen/FischNachtragen.logik.js',
  './js/vorlagen/Fische.js',
  './js/vorlagen/Fische.logik.js',
  './js/vorlagen/Futter.js',
  './js/vorlagen/Futter.logik.js',
  './js/vorlagen/Futterplatz.js',
  './js/vorlagen/Gewaesser.js',
  './js/vorlagen/Gewaesser.logik.js',
  './js/vorlagen/GewaesserNeu.js',
  './js/vorlagen/GewaesserNeu.logik.js',
  './js/vorlagen/KantenFinder.js',
  './js/vorlagen/KeinNetz.js',
  './js/vorlagen/KeineKarte.js',
  './js/vorlagen/KeineKarte.logik.js',
  './js/vorlagen/Kontext.js',
  './js/vorlagen/Kontext.logik.js',
  './js/vorlagen/KrisiuChat.js',
  './js/vorlagen/KrisiuChatNeu.js',
  './js/vorlagen/KrisiuChatNeu.logik.js',
  './js/vorlagen/KrisiuChats.js',
  './js/vorlagen/KrisiuLernt.js',
  './js/vorlagen/Logbuch.js',
  './js/vorlagen/Logbuch.logik.js',
  './js/vorlagen/Main.js',
  './js/vorlagen/Mehr.js',
  './js/vorlagen/Mehr.logik.js',
  './js/vorlagen/Nachtragen.js',
  './js/vorlagen/Nachtragen.logik.js',
  './js/vorlagen/PlanErgebnis.js',
  './js/vorlagen/PlanTag.js',
  './js/vorlagen/PlanTag.logik.js',
  './js/vorlagen/Planen.js',
  './js/vorlagen/Planen.logik.js',
  './js/vorlagen/Rekorde.js',
  './js/vorlagen/Rekorde.logik.js',
  './js/vorlagen/Replay.js',
  './js/vorlagen/Replay.logik.js',
  './js/vorlagen/Rute.js',
  './js/vorlagen/Rute.logik.js',
  './js/vorlagen/RuteEinrichten.js',
  './js/vorlagen/RuteEinrichten.logik.js',
  './js/vorlagen/Ruten.js',
  './js/vorlagen/RutenTipp.js',
  './js/vorlagen/RutenTipp.logik.js',
  './js/vorlagen/SaisonKalender.js',
  './js/vorlagen/SaisonKalender.logik.js',
  './js/vorlagen/Schneider.js',
  './js/vorlagen/Schneider.logik.js',
  './js/vorlagen/SchnellBiss.js',
  './js/vorlagen/SchnellBiss.logik.js',
  './js/vorlagen/Spiel.js',
  './js/vorlagen/Spiel.logik.js',
  './js/vorlagen/Spot.js',
  './js/vorlagen/Spot.logik.js',
  './js/vorlagen/Sprache.js',
  './js/vorlagen/Steckbrief.js',
  './js/vorlagen/Steckbrief.logik.js',
  './js/vorlagen/Wecker.js',
  './js/vorlagen/Wecker.logik.js',
  './js/vorlagen/WetterZwilling.js',
  './js/vorlagen/WetterZwilling.logik.js',
  './js/vorlagen/Wiederfang.js',
  './js/vorlagen/Wiederfang.logik.js',
  './js/vorlagen/WindSee.js',
  './karte3d/lib/LICENSE-three.txt',
  './karte3d/lib/OrbitControls.js',
  './karte3d/lib/three.min.js',
  './karten/seen.json',
  './worker/krisiu-mitteilungen.js'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('fangbuch-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Die Seite schaltet eine neue Version erst frei, wenn der Nutzer "Aktualisieren" tippt.
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.type === 'PUSH_SERVER') event.waitUntil(pushZiel(event.data));
});

/* ---------- Mitteilungen vom eigenen Krisiu-Server (Cloudflare Worker) ---------- */
// Die Mitteilung kommt ohne Inhalt; der Text wird beim Server abgeholt. Wo der Server ist, merkt sich der SW selbst.
const PUSH = 'krisiu-push';
async function pushZiel(neu) {
  const c = await caches.open(PUSH);
  if (neu) { await c.put('./__push', new Response(JSON.stringify({ server: neu.server, id: neu.id }))); return neu; }
  const r = await c.match('./__push'); return r ? r.json() : null;
}
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const z = await pushZiel();
    let liste = [];
    if (z && z.server) { try { liste = await (await fetch(z.server + '/meldung?id=' + encodeURIComponent(z.id))).json(); } catch (e) { liste = []; } }
    if (!liste.length) liste = [{ art: 'leer', titel: 'Krisiu', text: 'Ich hab was für dich – schau in die App.' }];
    for (const m of liste) {
      const opt = { body: m.text, tag: 'krisiu-' + m.art, icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: Object.assign({ url: './#/Main' }, m), vibrate: [120, 60, 120] };
      if (m.art === 'daheim') opt.actions = [{ action: 'schreiben', title: 'Schreiben' }, { action: 'anrufen', title: 'Anrufen' }];
      if (m.art === 'frage') { opt.actions = [{ action: 'planen', title: 'Ansitz planen' }, { action: 'keinezeit', title: 'Keine Zeit' }]; opt.data.url = './#/Planen'; }
      if (m.art === 'umschwung' || m.art === 'wochenende') opt.data.url = './#/Planen';
      if (m.art === 'front') opt.data.url = './#/Ansitz';
      await self.registration.showNotification(m.titel || 'Krisiu', opt);
    }
  })());
});
self.addEventListener('notificationclick', event => {
  const n = event.notification, d = n.data || {}, a = event.action;
  let ziel = d.url || './';
  if (a === 'biss') ziel = './#/SchnellBiss';
  else if (a === 'sprechen') ziel = './#/Sprache';
  else if (a === 'planen') ziel = './#/Planen';
  if (a === 'schreiben' && d.nummer) ziel = 'sms:' + d.nummer + '?body=' + encodeURIComponent('Alles okay, bin noch am Wasser 🎣');
  else if (a === 'anrufen' && d.nummer) ziel = 'tel:' + d.nummer;
  else if ((a === 'schreiben' || a === 'anrufen') && !d.nummer) ziel = './#/Wecker';
  if (n.tag !== 'ansitz') n.close();
  event.waitUntil((async () => {
    if (a === 'keinezeit') { const z = await pushZiel(); if (z && z.server) await fetch(z.server + '/keinezeit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: z.id }) }).catch(() => {}); return; }
    if (/^(sms|tel):/.test(ziel)) return self.clients.openWindow(ziel);
    const url = new URL(ziel, self.registration.scope).href;
    const alle = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of alle) { if ('focus' in c) { await c.focus(); if ('navigate' in c) return c.navigate(url); } }
    return self.clients.openWindow(url);
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Schrift (Google Fonts): einmal laden, dann vom Gerät – damit sie auch ohne Netz da ist.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith((async () => {
      const cache = await caches.open(FONTS);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    })());
    return;
  }
  if (url.origin !== self.location.origin) return; // Wetterdienste gehen direkt ins Netz

  // 3D-Karten: kommen aus dem Kartenpaket, das auf dem Handy eingelesen wurde (nie aus dem Netz).
  const rel = url.href.split(/[?#]/)[0].slice(self.registration.scope.length);
  if (rel.startsWith('karte3d/') && !rel.startsWith('karte3d/lib/')) {
    event.respondWith((async () => {
      const k = await caches.open('krisiu-3d');
      const hit = await k.match(self.registration.scope + (rel.endsWith('/') ? rel + 'index.html' : rel));
      if (hit) return hit;
      if (req.mode === 'navigate') return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>3D-Karte</title>' +
        '<body style="margin:0;padding:32px 24px;background:#000;color:#ece8dc;font:17px/1.45 Barlow,system-ui,sans-serif">' +
        '<p>Für diesen See ist noch keine 3D-Karte auf dem Handy. Lies das Kartenpaket in der App unter „Mehr“ ein.</p>' +
        '<p><a href="../../#/Mehr" style="color:#00FF5E;font-weight:700">Zur App</a></p></body>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
      return new Response('', { status: 404 });
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(req);
    } catch (err) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
