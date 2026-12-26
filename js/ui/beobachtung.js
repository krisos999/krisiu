// Beobachtungen: Arten, Erkennung aus dem Text, Krisius Auswertung (feste Regeln, nur echte Einträge).
// Eine Beobachtung ist ein Eintrag type 'beobachtung' (kind = Art, notes = Text) – mit oder ohne Ansitz, Wetter kommt wie bei Fängen automatisch.

import { entries, sessions, lakes, spotsOf } from '../core/repo.js';
import { photosOf } from '../core/photos.js';
import { HOUR, isNum } from '../core/util.js';
import { druckKlasse, tagesKlasse } from './analyse.js';
import { datumKurz, zahl } from './app.js';
import { sag } from '../core/krisiu-texte.js';

export const ARTEN = ['Karpfen springen', 'Fressblasen', 'Karpfen gesehen', 'Vögel', 'Wasser', 'Wetter', 'Andere Angler', 'Sonstiges'];
/** Kurzname je Art (Felder beim Eintragen) – gleiche Reihenfolge wie ARTEN. */
export const ART_KURZ = ['Springen', 'Blasen', 'Gesehen', 'Vögel', 'Wasser', 'Wetter', 'Angler', 'Sonstiges'];
const ZEICHEN = ['springen', 'blasen', 'gesehen', 'voegel', 'wasser', 'wetter', 'angler', 'sonstiges'];
/** Zeichen einer Art (Schlüssel für data-art); alles Unbekannte bekommt das Blatt von „Sonstiges“. */
export const zeichenVon = art => ZEICHEN[ARTEN.indexOf(art)] || 'sonstiges';
// Reihenfolge zählt: das Erste, was passt, gewinnt
const WORTE = [
  [/spring|springer|sprung|platsch|klatsch/i, 'Karpfen springen'],
  [/blase|blubber|perl/i, 'Fressblasen'],
  [/kormoran|reiher|taucher|möwe|vogel|vögel|eisvogel|ente|gans|schwan/i, 'Vögel'],
  [/angler|gefangen|fang von|nachbar|boot|kollege/i, 'Andere Angler'],
  [/trüb|klar|farbe|alge|wassertemp|blüte|schaum|laub|pegel|hochwasser|niedrig/i, 'Wasser'],
  [/wind|nebel|regen|gewitter|sonne|wolke|frost|hagel|schnee|front/i, 'Wetter'],
  [/gesehen|zieh|rücken|schwanz|flosse|wühl|schilf|seerose|oberfläche|buckel|karpfen|fisch/i, 'Karpfen gesehen']
];
/** Art aus dem gesprochenen oder getippten Text erraten (oder null). */
export function artAus(text) {
  const t = String(text || '');
  for (const [re, art] of WORTE) if (re.test(t)) return art;
  return null;
}

const BISS = ['fang', 'fehlbiss', 'verloren'];
const p2 = n => String(n).padStart(2, '0');
const uhr = ts => { const d = new Date(ts); return d.getHours() + ':' + p2(d.getMinutes()); };
const dauerKurz = ms => { const m = Math.max(1, Math.round(ms / 60000)); return Math.floor(m / 60) + ':' + p2(m % 60) + ' h'; };
const ADJ = { fallend: 'fallendem', steigend: 'steigendem', stabil: 'stabilem' };

/** Beobachtungen + Bisse laden: für einen Ansitz (sessionId) oder für Gewässer (lakeIds; leer = alle). */
export async function beobLaden({ sessionId = null, lakeIds = null } = {}) {
  const alle = await entries.list();
  const passt = e => (sessionId ? e.sessionId === sessionId : !lakeIds || lakeIds.includes(e.lakeId));
  const beob = alle.filter(e => e.type === 'beobachtung' && passt(e)).sort((a, b) => b.ts - a.ts);
  const seen = sessionId ? null : lakeIds;
  const bisse = alle.filter(e => BISS.includes(e.type) && (!seen || seen.includes(e.lakeId))).sort((a, b) => a.ts - b.ts);
  return { beob, bisse };
}
/** Erster Biss am selben Gewässer in den 3 Stunden nach der Beobachtung (nur sinnvoll, wenn währenddessen geangelt wurde). */
export function bissDanach(b, bisse) { return bisse.find(x => x.lakeId === b.lakeId && x.ts > b.ts && x.ts <= b.ts + 3 * HOUR) || null; }

function meist(werte) {
  const z = {}; werte.filter(Boolean).forEach(w => { z[w] = (z[w] || 0) + 1; });
  const k = Object.keys(z).sort((a, b) => z[b] - z[a])[0];
  return k ? { k, n: z[k], von: werte.filter(Boolean).length } : null;
}
const anteil = (m, n) => (n > 1 ? ' (' + m.n + ' von ' + m.von + ')' : '');

/** Krisius Blick: je Art Häufigkeit, typisches Wetter, Biss danach; dazu der Vergleich mit den Fängen. Nur aus echten Einträgen. */
export function auswerten(beob, bisse, { seeText = '' } = {}) {
  const gruppen = {};
  beob.forEach(b => { const a = b.kind || 'Sonstiges'; (gruppen[a] = gruppen[a] || []).push(b); });
  const arten = Object.keys(gruppen).map(art => {
    const L = gruppen[art], n = L.length;
    const tag = meist(L.map(tagesKlasse)), druck = meist(L.map(b => druckKlasse(b.weather)));
    const temps = L.map(b => b.weather && b.weather.tempC).filter(isNum);
    const teile = [tag ? (n > 1 ? 'Meist ' : '') + tag.k + anteil(tag, n) : null, druck ? 'Druck ' + druck.k + anteil(druck, n) : null,
      temps.length ? (Math.round(Math.min(...temps)) === Math.round(Math.max(...temps)) ? Math.round(temps[0]) + ' °C' : Math.round(Math.min(...temps)) + '–' + Math.round(Math.max(...temps)) + ' °C') : null].filter(Boolean);
    const mit = L.filter(b => b.sessionId), k = mit.filter(b => bissDanach(b, bisse)).length;
    return {
      art, zk: zeichenVon(art), n, nMit: mit.length, k,
      titel: art + ' · ' + n + '×',
      wann: teile.length ? teile.join(' · ') : 'Wetter wird noch nachgeladen',
      danach: mit.length ? 'Biss binnen 3 h danach: ' + k + ' von ' + mit.length : '',   // ohne Ansitz weiß niemand, ob danach ein Biss kam – das sagt einmal der Hinweis unten
      farbe: mit.length >= 3 && k / mit.length >= 0.6 ? '#00FF5E' : k > 0 ? '#ece8dc' : '#a39f93'
    };
  }).sort((a, b) => b.n - a.n);
  // Krisius Satz
  let satz;
  if (!beob.length) satz = sag('beob.leer', {}, 'beob-leer');
  else {
    const kand = arten.filter(a => a.nMit >= 3).sort((a, b) => b.k / b.nMit - a.k / a.nMit)[0];
    satz = !kand ? sag('beob.zuwenig', { n: beob.length }, 'beob-zuwenig-' + beob.length)
      : kand.k / kand.nMit >= 0.6 ? sag('beob.muster', { art: kand.art, k: kand.k, n: kand.nMit }, 'beob-muster-' + kand.art)
        : sag('beob.ohneMuster', { art: kand.art, k: kand.k, n: kand.nMit }, 'beob-ohne-' + kand.art);
  }
  // Vergleich mit den Fängen am selben Gewässer: häufigste Druck-Lage bei Fängen und bei der häufigsten Beobachtung
  let vergleich = '';
  const faenge = bisse.filter(x => x.type === 'fang'), fd = meist(faenge.map(f => druckKlasse(f.weather)));
  const top = arten[0];
  if (fd && fd.von >= 3 && top) {
    const L = gruppen[top.art], bd = L.map(b => druckKlasse(b.weather)).filter(Boolean), gleich = bd.filter(x => x === fd.k).length;
    if (bd.length) vergleich = 'Deine Fänge' + (seeText ? ' ' + seeText : '') + ' kamen ' + fd.n + ' von ' + fd.von + ' Mal bei ' + ADJ[fd.k] + ' Druck – deine Beobachtungen „' + top.art + '“ ' + gleich + ' von ' + bd.length + ' Mal auch.';
  }
  const hinweis = arten.some(a => !a.nMit) ? 'Ob danach ein Biss kam, zählt nur bei Beobachtungen im Ansitz.' : '';
  return { arten, satz, vergleich, hinweis };
}

/** „Heute · Sa 26.12.“, „Gestern · Fr 25.12.“, sonst „Do 24.12.“ (in anderen Jahren mit Jahr). */
export function tagTitel(ts, jetzt = Date.now()) {
  const d = new Date(ts), h = new Date(jetzt), tag = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((tag(h) - tag(d)) / (24 * HOUR));
  const text = datumKurz(d) + (d.getFullYear() !== h.getFullYear() ? d.getFullYear() : '');
  return (diff === 0 ? 'Heute · ' : diff === 1 ? 'Gestern · ' : '') + text;
}
/** Schlüssel des Kalendertags (Ortszeit) – zum Gruppieren der Liste. */
export const tagKey = ts => { const d = new Date(ts); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };

/** Eine Zeile im Tagebuch: Zeichen der Art, Uhrzeit (und Spot), Notiz, Bilder, Wetter in einer Zeile, Biss danach. */
export async function listenZeile(b, bisse, see) {
  const w = b.weather || null, c = b.ctx || {};
  const druck = w ? druckKlasse(w) : null;
  const wetter = !w ? (b.weatherState === 'ohne-ort' ? '' : 'Wetter wird nachgeladen …') : [
    isNum(w.tempC) ? zahl(w.tempC) + ' °C' : null,
    isNum(w.pressureHpa) ? zahl(w.pressureHpa, 0) + ' hPa' + (druck ? ' ' + druck : '') : druck ? 'Druck ' + druck : null,
    w.windDir ? 'Wind ' + w.windDir + (isNum(w.windKmh) ? ' ' + Math.round(w.windKmh) + ' km/h' : '') : null].filter(Boolean).join(' · ');
  const x = b.sessionId ? bissDanach(b, bisse) : null;
  const bilder = (await photosOf(b.id)).map(p => ({ url: URL.createObjectURL(p.thumb || p.blob), alt: 'Bild zur Beobachtung' }));
  return {
    id: b.id, ts: b.ts, tag: tagKey(b.ts), mond: c.moonName || '',
    zk: zeichenVon(b.kind), art: b.kind || 'Beobachtung', meta: uhr(b.ts) + ' Uhr' + (b.spotName ? ' · ' + b.spotName : ''), see: see || '',
    text: b.notes || '', bilder, wetter, ansitz: !!b.sessionId,
    biss: x ? 'Biss nach ' + dauerKurz(x.ts - b.ts) + ' · ' + (x.type === 'fang' ? x.species || 'Fang' : x.type === 'fehlbiss' ? 'Fehlbiss' : 'verloren') : ''
  };
}
