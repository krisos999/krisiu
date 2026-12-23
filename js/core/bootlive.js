// Boot Live: eigene Android-App, die den Deeper im Futterboot empfängt. Eine Webseite darf das nicht (kein UDP),
// deshalb öffnet Krisiu die App über einen Link und gibt ihr das Gewässer und die Plätze mit.
// Alles läuft von App zu App auf dem Handy: Der Teil hinter # und der intent-Link gehen nicht ins Netz.
import { spots, spotsOf, mapOf } from './repo.js';
import { geoZuKarte, karteZuGeo } from './karte.js';

/** Den Knopf gibt es nur auf Android und nur für Seen, deren 3D-Karte auf dem Handy liegt. */
export const bootMoeglich = () => /Android/i.test(navigator.userAgent);

export const packen = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const auspacken = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

/** Plätze eines Sees für Boot Live: [id, Name, Breite, Länge, Tiefe]. Ohne Lage oder schon aus Boot Live: weglassen. */
export async function plaetzeFuerBoot(lake) {
  const map = await mapOf(lake.id), aus = [];
  for (const s of await spotsOf(lake.id)) {
    if (s.bootId) continue;
    const g = s.lat != null && s.lon != null ? s : s.x != null ? karteZuGeo(map, s.x, s.y) : null;
    if (g) aus.push([s.id, s.name.slice(0, 60), +g.lat.toFixed(6), +g.lon.toFixed(6), s.depthM == null ? null : s.depthM]);
  }
  return aus.slice(0, 40);
}

/** Link, der Boot Live beim richtigen See öffnet. Fehlt die App, kommt man auf Maps mit einem Hinweis zurück. */
export function bootLink(see, plaetze = []) {
  const zurueck = new URL('#/KantenFinder/bootfehlt', document.baseURI).href;
  return 'intent://see/' + encodeURIComponent(see.toUpperCase()) + (plaetze.length ? '?p=' + packen({ s: see.toUpperCase(), p: plaetze }) : '') +
    '#Intent;scheme=bootlive;package=de.krisiu.boot;S.browser_fallback_url=' + encodeURIComponent(zurueck) + ';end';
}

/** Was Boot Live geschickt hat, geprüft: { s: Kürzel, p: [{ id, name, lat, lon, tiefe, gemessen, zeit }] }. Wirft, wenn es nicht passt. */
export function bootLesen(text) {
  let o = null; try { o = auspacken(text); } catch (e) { /* unten */ }
  if (!o || !/^[A-Z0-9]{2,8}$/.test(o.s || '') || !Array.isArray(o.p)) throw new Error('Das sind keine Plätze aus Boot Live.');
  const p = o.p.slice(0, 60).filter(q => Array.isArray(q) && /^[a-z0-9]{4,20}$/.test(q[0]) && typeof q[1] === 'string' && q[1].trim() && Math.abs(q[2]) <= 90 && Math.abs(q[3]) <= 180)
    .map(q => ({ id: q[0], name: q[1].trim().slice(0, 60), lat: +q[2], lon: +q[3], tiefe: typeof q[4] === 'number' && q[4] > 0 && q[4] < 100 ? q[4] : null, gemessen: q[5] === 1, zeit: +q[6] || 0 }));
  return { s: o.s, p };
}

/** Plätze als Spots speichern. Derselbe Platz wird aktualisiert, nicht doppelt angelegt. */
export async function bootSpeichern(lake, liste) {
  const map = await mapOf(lake.id), da = await spotsOf(lake.id);
  let neu = 0, alt = 0;
  for (const q of liste) {
    const v = da.find(s => s.bootId === q.id), k = geoZuKarte(map, q.lat, q.lon);
    const note = 'Aus Boot Live' + (q.zeit ? ' vom ' + new Date(q.zeit).toLocaleDateString('de-DE') : '') + (q.tiefe != null ? (q.gemessen ? ', Tiefe mit dem Deeper gemessen' : ', Tiefe aus der Seekarte') : '') + '.';
    await spots.save(Object.assign(v ? { id: v.id } : { kind: 'punkt', note }, { lakeId: lake.id, bootId: q.id, name: q.name, lat: q.lat, lon: q.lon, depthM: q.tiefe, x: k ? k.x : null, y: k ? k.y : null }));
    if (v) alt++; else neu++;
  }
  return { neu, alt };
}
