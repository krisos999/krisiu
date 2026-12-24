// KrisiuBoot: eigene Android-App, die den Deeper im Futterboot empfängt. Eine Webseite darf das nicht (kein UDP),
// deshalb öffnet Krisiu die App über einen Link und gibt ihr das Gewässer und die Plätze mit.
// Alles läuft von App zu App auf dem Handy: Der Teil hinter # und der intent-Link gehen nicht ins Netz.
import { spots, spotsOf, mapOf } from './repo.js';
import { geoZuKarte, karteZuGeo } from './karte.js';

/** Den Knopf gibt es nur auf Android und nur für Seen, deren 3D-Karte auf dem Handy liegt. */
export const bootMoeglich = () => /Android/i.test(navigator.userAgent);

export const packen = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const auspacken = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

/** Plätze eines Sees für KrisiuBoot: [id, Name, Breite, Länge, Tiefe, Notiz]. Ohne Lage oder schon aus KrisiuBoot: weglassen. */
export async function plaetzeFuerBoot(lake) {
  const map = await mapOf(lake.id), aus = [];
  for (const s of await spotsOf(lake.id)) {
    if (s.bootId) continue;
    const g = s.lat != null && s.lon != null ? s : s.x != null ? karteZuGeo(map, s.x, s.y) : null;
    if (g) aus.push([s.id, s.name.slice(0, 60), +g.lat.toFixed(6), +g.lon.toFixed(6), s.depthM == null ? null : s.depthM, (s.note || '').slice(0, 200)]);
  }
  return aus.slice(0, 40);
}

/** In Krisiu gelöschte Spots dieses Sees, für KrisiuBoot: die Kennung, unter der KrisiuBoot den Platz kennt. Neueste zuerst. */
export async function wegFuerBoot(lake) {
  return (await spots.list({ withDeleted: true })).filter(s => s.lakeId === lake.id && s.deletedAt)
    .sort((a, b) => b.deletedAt - a.deletedAt).slice(0, 60).map(s => s.bootId || s.id).filter(k => /^[A-Za-z0-9_-]{2,40}$/.test(k));
}

/** Link, der KrisiuBoot beim richtigen See öffnet. Fehlt die App, kommt man auf Maps mit einem Hinweis zurück. */
export function bootLink(see, plaetze = [], weg = []) {
  const zurueck = new URL('#/KantenFinder/bootfehlt', document.baseURI).href;
  return 'intent://see/' + encodeURIComponent(see.toUpperCase()) + (plaetze.length || weg.length ? '?p=' + packen(Object.assign({ s: see.toUpperCase(), p: plaetze }, weg.length ? { w: weg } : {})) : '') +
    '#Intent;scheme=bootlive;package=de.krisiu.boot;S.browser_fallback_url=' + encodeURIComponent(zurueck) + ';end';
}

/** Was KrisiuBoot geschickt hat, geprüft: { s: Kürzel, p: [{ id, name, lat, lon, tiefe, gemessen, zeit, art, notiz, favorit, grund, gruppe }], w: [in KrisiuBoot gelöschte Kennungen] }. Wirft, wenn es nicht passt. */
export function bootLesen(text) {
  let o = null; try { o = auspacken(text); } catch (e) { /* unten */ }
  if (!o || !/^[A-Z0-9]{2,8}$/.test(o.s || '') || !Array.isArray(o.p)) throw new Error('Das sind keine Plätze aus KrisiuBoot.');
  const p = o.p.slice(0, 60).filter(q => Array.isArray(q) && /^[a-z0-9]{4,20}$/.test(q[0]) && typeof q[1] === 'string' && q[1].trim() && Math.abs(q[2]) <= 90 && Math.abs(q[3]) <= 180)
    .map(q => ({ id: q[0], name: q[1].trim().slice(0, 60), lat: +q[2], lon: +q[3], tiefe: typeof q[4] === 'number' && q[4] > 0 && q[4] < 100 ? q[4] : null, gemessen: q[5] === 1, zeit: +q[6] || 0,
      art: typeof q[7] === 'string' ? q[7].trim().slice(0, 20) : '', notiz: typeof q[8] === 'string' ? q[8].trim().slice(0, 200) : '', favorit: q[9] === 1, grund: ['weich', 'mittel', 'hart'].includes(q[10]) ? q[10] : '', gruppe: typeof q[11] === 'string' ? q[11].trim().slice(0, 40) : '' }));
  const w = Array.isArray(o.w) ? o.w.filter(k => typeof k === 'string' && /^[a-z0-9]{4,20}$/.test(k)).slice(0, 200) : [];
  return { s: o.s, p, w };
}

/** Plätze als Spots speichern. Derselbe Platz wird aktualisiert, nicht doppelt angelegt. */
export async function bootSpeichern(lake, liste) {
  const map = await mapOf(lake.id), da = await spotsOf(lake.id);
  let neu = 0, alt = 0;
  for (const q of liste) {
    const v = da.find(s => s.bootId === q.id), k = geoZuKarte(map, q.lat, q.lon);
    const her = 'Aus KrisiuBoot' + (q.zeit ? ' vom ' + new Date(q.zeit).toLocaleDateString('de-DE') : '') + (q.tiefe != null ? (q.gemessen ? ', Tiefe mit dem Deeper gemessen' : ', Tiefe aus der Seekarte') : '') + '.';
    // Art, Favorit und deine Notiz aus KrisiuBoot stehen vorn. Eine in Krisiu selbst geänderte Notiz bleibt, wie sie ist.
    const note = [q.favorit ? 'Favorit.' : '', q.gruppe ? 'Gruppe ' + q.gruppe + '.' : '', q.art && q.art !== 'Platz' ? q.art + '.' : '', q.notiz, her].filter(Boolean).join(' ');
    const darf = !v || !v.note || v.note === v.bootNote;
    await spots.save(Object.assign(v ? { ...v } : { kind: 'punkt' }, darf ? { note, bootNote: note } : {}, q.grund && !(v && v.ground) ? { ground: q.grund } : {}, { lakeId: lake.id, bootId: q.id, bootGroup: q.gruppe || '', name: q.name, lat: q.lat, lon: q.lon, depthM: q.tiefe, x: k ? k.x : null, y: k ? k.y : null }));
    if (v) alt++; else neu++;
  }
  return { neu, alt };
}

/** Spots, die aus KrisiuBoot kamen und dort gelöscht wurden. Wer „Behalten“ gesagt hat, wird nicht noch einmal gefragt. */
export async function bootGeloeschte(lake, w) {
  return w.length ? (await spotsOf(lake.id)).filter(s => s.bootId && w.includes(s.bootId) && !s.bootBleibt) : [];
}
export async function bootLoeschen(liste) { let n = 0; for (const s of liste) if (await spots.remove(s.id)) n++; return n; }
export async function bootBehalten(liste) { for (const s of liste) await spots.patch(s.id, { bootBleibt: true }); }
