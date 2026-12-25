// Fang eintragen über mehrere Seiten: Fang → (Lag sie wie vorher? / Angaben zur Rute?) → speichern → Ansitz mit Krisiu-Glückwunsch.
import { sessions, entries, fish } from '../core/repo.js';
import { savePhoto } from '../core/photos.js';
import { syncWeather } from '../core/weather-sync.js';
import { go, sicher } from '../ui/app.js';
import { rutenVon, zahlen } from '../ui/daten.js';

let offen = null;   // { s, art, gewichtKg, zeit 'YYYY-MM-DDTHH:MM', foto File|null, nr, vorgefuettert true|false|null }
export const fangOffen = () => offen;
export const fangMerken = f => { offen = f; };

export const eingerichtet = r => !!(r && (r.spot || (r.koeder && r.koeder.length) || r.montage));

/** Welche Frage kommt nach „Speichern“? 'vorher' (Rute hat schon gefangen), 'eingerichtet' (vorab eingerichtet) oder 'angaben'. */
export async function naechsterSchritt(f) {
  const z = await zahlen(f.s);
  const schon = z.eintraege.some(e => e.type === 'fang' && e.rod === 'Rute ' + f.nr);
  const r = rutenVon(f.s).find(x => x.nr === f.nr);
  return schon ? 'vorher' : eingerichtet(r) ? 'eingerichtet' : 'angaben';
}

/** Setup einer Rute ändern (ab jetzt gültig); fehlende Ruten werden ergänzt. */
export async function ruteSetzen(s, nr, setup) {
  const ruten = rutenVon(s).map(r => Object.assign({}, r));
  let i = ruten.findIndex(r => r.nr === nr);                       // nach Nummer, nicht nach Platz in der Liste – Lücken sind erlaubt
  if (i < 0) { ruten.push({ nr }); ruten.sort((a, b) => a.nr - b.nr); i = ruten.findIndex(r => r.nr === nr); }
  const alt = ruten[i];
  const neu = Object.assign({}, alt, setup, { nr, seit: new Date().toISOString() });
  ruten[i] = neu;
  const verlauf = (s.rodSetupsVerlauf || []).concat(alt && eingerichtet(alt) ? [Object.assign({ bis: neu.seit }, alt)] : []);
  return sicher(() => sessions.save(Object.assign({}, s, { rodSetups: ruten, rods: ruten.length, rodSetupsVerlauf: verlauf })));
}

/** Kleinste freie Rutennummer (für „Rute hinzufügen“ / „+ Neue Rute“). */
export function freieRute(s) { const da = new Set(rutenVon(s).map(r => r.nr)); let k = 1; while (da.has(k)) k++; return k; }

/** Rute aus dem laufenden Ansitz nehmen. Ihr letztes Setup bleibt im Verlauf (für Biss-Karte und Replay), ihre Bisse bleiben. Eine Rute bleibt immer. */
export async function ruteEntfernen(s, nr) {
  const alle = rutenVon(s), alt = alle.find(r => r.nr === nr), rest = alle.filter(r => r.nr !== nr).map(r => Object.assign({}, r));
  if (!alt || !rest.length) return null;
  const verlauf = (s.rodSetupsVerlauf || []).concat(eingerichtet(alt) ? [Object.assign({ bis: new Date().toISOString() }, alt)] : []);
  return sicher(() => sessions.save(Object.assign({}, s, { rodSetups: rest, rods: rest.length, rodSetupsVerlauf: verlauf })));
}

/** Foto an einen Fang hängen. Der erste Fisch dieser Art mit Foto bekommt gleich einen Steckbrief; sonst fragt „Meine Fänge“: Kennst du den? */
async function fotoZumFang(e, foto) {
  await sicher(() => savePhoto(e.id, foto));
  const { kandidaten } = await import('../ui/fische.js');
  if (!(await kandidaten(e)).length) {
    const fi = await sicher(() => fish.save({ lakeId: e.lakeId, species: e.species }));
    if (fi) await sicher(() => entries.save({ id: e.id, fishId: fi.id }));
  }
}

/** Fisch eines beendeten Ansitzes einzeln nachtragen (Seite „Fisch nachtragen“). rute = Setup aus dem Ansitz oder null. */
export async function fangNachtragen(s, { art, gewichtKg, zeit, foto, rute }) {
  const r = rute || {};
  const e = await sicher(() => entries.save({
    lakeId: s.lakeId, sessionId: s.id, type: 'fang', species: art, weightKg: gewichtKg, time: zeit,
    rod: rute ? 'Rute ' + rute.nr : null, bait: (r.koeder || []).join(' + ') || null, spotName: r.spot || null, rig: r.montage || null,
    spotXY: r.kx != null ? { x: r.kx, y: r.ky } : null, entfernungM: r.entfernungM || null, nachgetragen: true
  }));
  if (!e) return null;
  if (foto) await fotoZumFang(e, foto);
  syncWeather();
  return e;
}

/** Speichert den offenen Fang mit dem Setup der Rute (oder ohne Angaben). */
export async function fangSpeichern({ ohneAngaben = false } = {}) {
  const f = offen; if (!f) return go('Ansitz');
  const s = await sessions.get(f.s.id);
  const r = ohneAngaben ? {} : (rutenVon(s).find(x => x.nr === f.nr) || {});
  const e = await sicher(() => entries.save({
    lakeId: s.lakeId, sessionId: s.id, type: 'fang', species: f.art, weightKg: f.gewichtKg, time: f.zeit,
    rod: 'Rute ' + f.nr, bait: (r.koeder || []).join(' + ') || null, spotName: r.spot || null, rig: r.montage || null,
    spotXY: r.kx != null ? { x: r.kx, y: r.ky } : null, entfernungM: r.entfernungM || null, vorgefuettert: f.vorgefuettert
  }));
  if (!e) return;
  // Ein offener Schnell-Biss dieser Rute (aus der Mitteilung) war genau dieser Fisch – der fällt weg.
  const schnell = (await zahlen(s)).eintraege.filter(x => x.notes === 'Schnell-Biss (offen)' && x.id !== e.id && (!x.rod || x.rod === e.rod) && e.ts - x.ts >= -10 * 60000 && e.ts - x.ts < 6 * 3600e3);
  if (schnell.length) await sicher(() => entries.remove(schnell[schnell.length - 1].id));
  if (f.foto) await fotoZumFang(e, f.foto);
  offen = null;
  syncWeather();
  go('Ansitz');
}

/* ---------- Entwurf einer Rute (Spot von der Karte, Fotos), bis „übernehmen“ / „speichern“ ---------- */
let rutenEntwurf = null;   // { sid, nr, spot, entfernungM, kx, ky, fotos: { spot, montage } }
export function rutenEntwurfVon(s, nr) {
  if (!rutenEntwurf || rutenEntwurf.sid !== s.id || rutenEntwurf.nr !== nr) rutenEntwurf = { sid: s.id, nr, fotos: {} };
  return rutenEntwurf;
}
export const rutenEntwurfWeg = () => { rutenEntwurf = null; };

/** Speichert die Fotos eines Rutensetups (Spot, Montage) – sie hängen an „rute:<Ansitz>:<Rute>:<Art>“. */
export async function rutenFotosSpeichern(s, nr, fotos) {
  for (const [art, f] of Object.entries(fotos || {})) if (f) await sicher(() => savePhoto('rute:' + s.id + ':' + nr + ':' + art, f));
}
