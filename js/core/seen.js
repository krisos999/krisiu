// Die Gewässer dieser App: Name und Lage, dazu Luftbild und Ufer (karten/seen.json),
// damit Wetter, Chancen, Planen und die Karte sofort gehen.
// Spots, Fangzonen, Tiefen, Kanten und Tipps stehen NICHT hier – die kommen aus der privaten Startdatei
// (Abgleich über das Kürzel, siehe startdatei.js; sie ersetzt die eingebaute Karte durch die vollständige).
import { lakes, maps, mapOf, settings, sessions, entries, spots, fish } from './repo.js';
import { plaene } from './plaene.js';

/** `ab` = Stand, mit dem das Gewässer dazukam (ohne Angabe: 1). */
export const EINGEBAUT = [
  { short: 'ACW', name: 'ACW Großer Weiher', lat: 50.294, lon: 9.247, art: 'weiher' },
  { short: 'VSA', name: 'VSA Angelsee', lat: 50.568, lon: 8.623, art: 'baggersee' },
  { short: 'ERLE', name: 'ACW Erle', lat: 50.289, lon: 9.254, art: 'weiher', ab: 2 }   // 0.62.0: zweites Gewässer des ACW; hieß bis 0.62.1 „Erle ACW“, vom Angler am 29.12. umbenannt
];
/** Umbenannte eingebaute Gewässer: [Kürzel, alter Name, neuer Name, ab Stand]. Gilt nur, wenn das Gewässer noch den alten eingebauten Namen trägt –
 *  hat der Angler es selbst anders genannt, bleibt sein Name. */
const UMBENANNT = [['ERLE', 'Erle ACW', 'ACW Erle', 3]];
/** Reihenfolge der Gewässer in allen Listen: nach dem Kürzel (ACW · ERLE · VSA), bei gleichem Kürzel nach dem Namen. */
export const seeOrdnung = (a, b) => String(a.short || a.name || '').localeCompare(String(b.short || b.name || ''), 'de') || String(a.name || '').localeCompare(String(b.name || ''), 'de');
/** Stand der eingebauten Gewässer. Erhöhen, wenn ein Gewässer dazukommt (und ihm dieses `ab` geben) oder eines umbenannt wird. */
export const SEEN_STAND = 3;

/** Einmal je Gerät und Stand: neu dazugekommene Gewässer anlegen. Ein Gerät, das schon einen älteren Stand hat,
 *  bekommt nur die Gewässer danach – später Gelöschtes kommt nicht von selbst zurück. */
export async function seenEinbauen() {
  const stand = Number(await settings.get('seen-eingebaut')) || 0;
  if (stand >= SEEN_STAND) return 0;
  const da = await lakes.list();
  let neu = 0;
  for (const L of EINGEBAUT) {
    if ((L.ab || 1) <= stand) continue;
    if (da.some(l => l.short === L.short || l.name.toLowerCase() === L.name.toLowerCase())) continue;
    const { ab, ...see } = L;
    await lakes.save(see); neu++;
  }
  for (const [short, alt, name, ab] of UMBENANNT) {
    if (ab <= stand) continue;
    const l = da.find(x => x.short === short && x.name === alt);
    if (l) await lakes.save(Object.assign({}, l, { name }));
  }
  await settings.set('seen-eingebaut', SEEN_STAND);
  return neu;
}

/** Stand der eingebauten Luftbilder. Erhöhen, wenn karten/seen.json bessere Bilder bringt – dann holt jedes Gerät sie einmal nach. */
export const BILD_STAND = 5;   // 5: Karte für die Erle (0,4 m je Pixel, 29.12.) · 4: schärfere Luftbilder (ACW 0,58 m, VSA 0,5 m je Pixel, 29.11.) · 3: Uferlinie ACW mit der Spitze des Westarms (28.11.)
const unserBild = m => /^Luftbild © HVBG Hessen/.test(m.source || '');

/** Einmal je Gerät und Bild-Stand: Luftbild und Ufer für die eingebauten Gewässer.
 *  Fehlt die Karte, wird sie angelegt. Liegt dort schon unser Luftbild (auch aus der Startdatei), werden nur Bild und
 *  Uferlinie erneuert – Spots, Tiefen, Kanten und der Angelplatz bleiben. Eine eigene Karte des Anglers bleibt unberührt. */
export async function kartenEinbauen(erzwingen = false) {
  if (!erzwingen && (await settings.get('karten-eingebaut')) >= BILD_STAND) return 0;
  const karten = await (await fetch('./karten/seen.json')).json();
  const da = await lakes.list();
  let neu = 0;
  for (const L of EINGEBAUT) {
    const lake = da.find(l => l.short === L.short), k = karten[L.short];
    if (!lake || !k) continue;
    const alt = await mapOf(lake.id);
    if (!alt) { await maps.save(Object.assign({}, k, { lakeId: lake.id })); neu++; continue; }
    if (!unserBild(alt) || (alt.bild || 1) >= (k.bild || 1) || alt.w !== k.w || alt.h !== k.h) continue;
    // Bild und Ufer kommen neu; Tiefenlinien, Löcher und alles andere aus der Startdatei bleiben.
    const eigen = (alt.lines || []).filter(l => l.art !== 'ufer' && l.art !== 'insel');
    await maps.save(Object.assign({}, alt, { image: k.image, lines: k.lines.concat(eigen), bild: k.bild, bildHinweis: k.bildHinweis || null,
      source: alt.source.replace(' (Nachbarsee übermalt)', '') })); neu++;
  }
  await settings.set('karten-eingebaut', BILD_STAND);
  return neu;
}

/** Hat die Karte schon die privaten Schichten aus der Startdatei (Tiefe, Grund, Gefälle, Kanten)? */
export const kartePrivat = m => !!(m && ((m.layers && (m.layers.tiefe || m.layers.grund || m.layers.gefaelle || m.layers.hot)) || m.kanten || m.hotspots));

/* ---------- Gewässer löschen ---------- */
const DAZU = { sessions, entries, spots, maps, fish };
/** Die eingebauten Gewässer (ACW, VSA, Erle) werden nicht gelöscht – nur selbst angelegte. */
export const istEingebaut = l => !!l && EINGEBAUT.some(E => E.short === l.short);
/** Was an einem Gewässer hängt (ohne Gelöschtes): Ansitze, Einträge, Spots, Karte, Fische, Pläne. */
export async function seeInhalt(lakeId) {
  const n = {};
  for (const [k, r] of Object.entries(DAZU)) n[k] = (await r.list()).filter(x => x.lakeId === lakeId).length;
  n.plaene = (await plaene()).filter(p => p.lakeId === lakeId).length;
  return n;
}
/** Löscht ein selbst angelegtes Gewässer mit allem, was daran hängt (Löschmarke wie überall). */
export async function seeLoeschen(lakeId) {
  const l = await lakes.get(lakeId);
  if (!l || l.deletedAt || istEingebaut(l)) return false;
  for (const r of Object.values(DAZU)) for (const x of (await r.list()).filter(x => x.lakeId === lakeId)) await r.remove(x.id);
  const pl = await plaene();
  if (pl.some(p => p.lakeId === lakeId)) await settings.set('plaene', pl.filter(p => p.lakeId !== lakeId));
  return lakes.remove(lakeId);
}

/** Fehlt die private Startdatei? (Gewässer da, aber nirgends eigene Spots oder private Kartenteile) – Start und Krisiu sagen es dann. */
export async function ohneStartdatei() {
  const ls = await lakes.list();
  for (const l of ls) if ((await spots.list()).some(x => x.lakeId === l.id) || kartePrivat(await mapOf(l.id))) return false;
  return ls.length > 0;
}
