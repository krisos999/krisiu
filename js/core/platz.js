// Angelplatz aus dem Standort: Die App fragt das Handy, wo du stehst, und trägt den Platz auf der Karte ein.
// Der Standort bleibt auf dem Gerät. Eingetragen wird nur, wenn du wirklich auf der Karte des Sees stehst.
import { sessions, mapOf } from './repo.js';
import { getPosition } from './geo.js';
import { geoZuKarte, aufKarte } from './karte.js';

export const PLATZ_GENAU_M = 50;          // gröber als das taugt nicht für Wurfweiten
const r1 = v => Math.round(v * 10) / 10;

/** Standort → Punkt auf der Karte (Meter) oder ein Grund, warum es nicht geht: karte | standort | fern | ungenau. */
export async function standortAufKarte(map, { pos = null, timeoutMs = 15000, maxAlterMs = 60000 } = {}) {
  if (!map || !map.geo) return { grund: 'karte' };
  let p = pos;
  if (!p) { try { p = await getPosition({ timeoutMs, maxAlterMs }); } catch (e) { return { grund: 'standort', text: e.message }; } }
  const m = geoZuKarte(map, p.lat, p.lon);
  if (!m || !aufKarte(map, m)) return { grund: 'fern' };
  if (p.accuracyM > PLATZ_GENAU_M) return { grund: 'ungenau', genauM: p.accuracyM };
  return { x: r1(m.x), y: r1(m.y), genauM: p.accuracyM };
}

/** Kurzer Satz, wenn der Standort nicht als Angelplatz taugt. */
export const platzGrundText = (r, lake) => r.grund === 'karte' ? 'Für diesen See fehlt noch die Karte mit Lage.'
  : r.grund === 'standort' ? r.text
  : r.grund === 'fern' ? 'Du stehst gerade nicht am ' + ((lake && lake.short) || 'See') + '.'
  : 'Der Standort ist zu ungenau (± ' + r.genauM + ' m).';

/** Trägt den Angelplatz in den laufenden Ansitz ein. ueberschreiben = false lässt einen vorhandenen Platz stehen.
 *  Liefert { session, platz } oder { grund }. */
export async function platzEintragen(sessionId, opts = {}) {
  const s0 = await sessions.get(sessionId);
  if (!s0 || s0.endTs != null) return { grund: 'ende' };
  if (s0.platz && !opts.ueberschreiben) return { grund: 'vorhanden' };
  const r = await standortAufKarte(await mapOf(s0.lakeId), opts);
  if (r.grund) return r;
  if (opts.abbrechen && opts.abbrechen()) return { grund: 'abbruch' };   // der Angler hat inzwischen selbst getippt
  const s = await sessions.get(sessionId);                       // inzwischen von Hand gesetzt? Dann gilt das.
  if (!s || s.endTs != null) return { grund: 'ende' };
  if (s.platz && !opts.ueberschreiben) return { grund: 'vorhanden' };
  const platz = { x: r.x, y: r.y, name: (s.platz && s.platz.name) || null, auto: true, genauM: r.genauM };
  return { session: await sessions.save({ id: s.id, platz }), platz };
}
