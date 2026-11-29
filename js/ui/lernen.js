// Krisiu lernt dich: vergleicht Krisius Tages-Sterne mit deinen echten Ansitzen (Bisse je Stunde, Schneider zählen mit)
// und passt die Gewichte der Faustregeln je See vorsichtig an. Ohne Oberfläche, ohne Netz – rechnet nur mit dem, was da ist.
//
// Modell (je See): erwartete Bisse = Stunden × exp(a + K·(Sterne-Rohwert − 2) + Σ β_f · Anteil der Zeit mit Merkmal f)
// β_f startet bei 0 (= Krisiu allgemein) und bewegt sich nur, wenn deine Ansitze es zeigen (Ridge-Prior, Newton-Schritte).
// Persönliche Sterne = allgemeiner Rohwert + Σ β_f / K für die Merkmale des Tages, höchstens ±1 Stern je Merkmal.

import { isNum, HOUR, DAY } from '../core/util.js';
import { tagesWerte, tagesSterne, BISS_ARTEN } from './analyse.js';

export const K = 0.6;              // ein Stern mehr ≈ 1,8-mal so viele Bisse (Annahme des allgemeinen Modells)
const PRIOR_SD = 0.35;             // wie weit ein Merkmal ohne starke Belege wandern darf (log-Einheiten, ≈ 0,6 Sterne)
const A_SD = 3;                    // Grundniveau des Sees: fast frei
export const MIN_STUNDEN = 3;      // kürzere Ansitze zählen nicht als Versuch
export const AB_PERSOENLICH = 3;   // ab so vielen Ansitzen rechnet Krisiu für dich mit
export const SICHER = 10;          // ab so vielen gilt es als belastbar

/** Die Merkmale der Faustregeln – gleiche Schwellen wie tagesSterne (analyse.js). basis = typischer Beitrag in Sternen. */
export const MERKMALE = [
  { key: 'umschwung', name: 'Umschwung kalt → mild', lage: 'beim Umschwung von kalt zu mild', basis: 1, test: (t, v, b) => !!b.umschwung },
  { key: 'nachtMild', name: 'Milde Nacht', lage: 'bei milden Nächten', basis: 0.5, test: t => isNum(t.nachtMin) && t.nachtMin >= 6 },
  { key: 'frost', name: 'Frostnacht', lage: 'bei Frostnächten', basis: -1, test: t => isNum(t.nachtMin) && t.nachtMin < 0 },
  { key: 'nachtKnapp', name: 'Nacht knapp über 0 °C', lage: 'bei Nächten knapp über null', basis: -0.5, test: t => isNum(t.nachtMin) && t.nachtMin >= 0 && t.nachtMin < 3 },
  { key: 'druckFaellt', name: 'Druck fällt', lage: 'bei fallendem Druck', basis: 0.5, test: (t, v, b) => isNum(b.druckAenderung) && b.druckAenderung <= -1.5 },
  { key: 'druckSteigt', name: 'Druck steigt', lage: 'bei steigendem Druck', basis: -0.5, test: (t, v, b) => isNum(b.druckAenderung) && b.druckAenderung >= 1.5 },
  { key: 'bedeckt', name: 'Bedeckter Himmel', lage: 'bei bedecktem Himmel', basis: 0.5, test: t => isNum(t.wolken) && t.wolken >= 70 },
  { key: 'klarHoch', name: 'Klar bei Hochdruck', lage: 'bei klarem Hochdruckwetter', basis: -0.5, test: t => isNum(t.wolken) && t.wolken <= 25 && isNum(t.druckMittel) && t.druckMittel >= 1022 },
  { key: 'windWarm', name: 'Wind aus Süd bis West', lage: 'bei Wind aus Süd bis West', basis: 0.5, test: t => !!t.wind && (t.windKmh || 0) >= 6 && ['S', 'SW', 'W'].includes(t.wind) },
  { key: 'windKalt', name: 'Wind aus Nord bis Ost', lage: 'bei Wind aus Nord bis Ost', basis: -0.5, test: t => !!t.wind && (t.windKmh || 0) >= 6 && ['N', 'NO', 'O'].includes(t.wind) },
  { key: 'tagMild', name: 'Milder Tag (10–25 °C)', lage: 'an milden Tagen', basis: 0.5, test: t => isNum(t.tagMax) && t.tagMax >= 10 && t.tagMax <= 25 },
  { key: 'dauerfrost', name: 'Dauerfrost', lage: 'bei Dauerfrost', basis: -0.5, test: t => isNum(t.tagMax) && t.tagMax < 0 },
  { key: 'hitze', name: 'Große Hitze (über 28 °C)', lage: 'bei großer Hitze', basis: -0.5, test: t => isNum(t.tagMax) && t.tagMax > 28 },
  { key: 'waermer', name: 'Wärmer als am Vortag', lage: 'bei Erwärmung', basis: 0.5, test: (t, v) => !!v && isNum(v.tagMax) && isNum(t.tagMax) && t.tagMax - v.tagMax >= 2 },
  { key: 'kaelter', name: 'Kälter als am Vortag', lage: 'bei Abkühlung', basis: -0.5, test: (t, v) => !!v && isNum(v.tagMax) && isNum(t.tagMax) && t.tagMax - v.tagMax <= -3 },
  { key: 'regen', name: 'Leichter Regen', lage: 'bei leichtem Regen', basis: 0.5, test: t => isNum(t.regen) && t.regen >= 0.5 && t.regen <= 8 },
  { key: 'kaltStabil', name: 'Kalt und stabil', lage: 'in kalt-stabilen Phasen', basis: null, test: (t, v, b) => !!b.kaltStabil },
  { key: 'nachtSerie', name: 'Milde Nächte in Folge', lage: 'nach mehreren milden Nächten', basis: 0.5, test: (t, v) => !!v && isNum(v.nachtMin) && isNum(t.nachtMin) && t.nachtMin >= 6 && v.nachtMin >= 6 },
  { key: 'windFrisch', name: 'Frischer Wind Süd bis West', lage: 'bei frischem Wind aus Süd bis West', basis: 0.5, test: t => !!t.wind && (t.windKmh || 0) >= 12 && ['S', 'SW', 'W'].includes(t.wind) },
  { key: 'tiefdruck', name: 'Tiefdruck', lage: 'bei Tiefdruck', basis: 0.5, test: t => isNum(t.druckMittel) && t.druckMittel <= 1010 }
];
const N = MERKMALE.length;
/** Typischer Beitrag „kalt und stabil“: Baggersee +½ (tiefes Wasser läuft), Weiher −½. */
export const basisVon = (m, art) => (m.key === 'kaltStabil' ? (art === 'weiher' ? -0.5 : 0.5) : m.basis);

const tag0 = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Tagesbewertung + Merkmale für einen Kalendertag aus Stundenwerten. */
export function tagMerkmale(hours, tagMs, art) {
  const t = tagesWerte(hours, tagMs), v = tagesWerte(hours, tagMs - DAY);
  const b = t ? tagesSterne(t, v, art) : null;
  if (!b) return null;
  return { tagMs, roh: b.roh, sterne: b.sterne, x: MERKMALE.map(m => (m.test(t, v, b) ? 1 : 0)) };
}

/**
 * Ein Ansitz als Lern-Beispiel: Stunden, Bisse, Fische, zeitgewichteter Sterne-Rohwert und Merkmal-Anteile.
 * hours = Stundenwerte von (Start − 1 Tag − 4 h) bis (Ende + 1 Tag). Gibt null, wenn das Wetter fehlt.
 */
export function beispiel(s, eintraege, hours, art) {
  const von = s.startTs, bis = s.endTs || s.startTs;
  const h = Math.max(0, (bis - von) / HOUR);
  // Nachgetragene Ansitze tragen ihre Zahlen direkt (fishCount, bitesCount) – wie zahlen() in daten.js
  const fische = Math.max(eintraege.filter(e => e.type === 'fang').length, s.fishCount || 0);
  const bisse = Math.max(eintraege.filter(e => BISS_ARTEN.includes(e.type)).length, s.bitesCount || 0, fische);
  const tage = [];
  for (let d = tag0(von); d < bis; d += DAY) {
    const o = Math.min(bis, d + DAY) - Math.max(von, d);
    if (o <= 0) continue;
    const m = tagMerkmale(hours, d, art);
    if (m) tage.push({ m, o });
  }
  if (h > 0 && !tage.length && bis - von < DAY) { const m = tagMerkmale(hours, tag0(von), art); if (m) tage.push({ m, o: bis - von }); }
  const summe = tage.reduce((a, x) => a + x.o, 0);
  if (!summe) return { id: s.id, von, bis, h, bisse, fische, wetter: false };
  const roh = tage.reduce((a, x) => a + x.m.roh * x.o, 0) / summe;
  const x = MERKMALE.map((_, i) => tage.reduce((a, d) => a + d.m.x[i] * d.o, 0) / summe);
  return { id: s.id, von, bis, h, bisse, fische, wetter: true, roh, sterne: Math.max(1, Math.min(5, Math.round(roh))), x };
}

/* ---------- kleine lineare Algebra ---------- */
function loese(A, b) {      // Gauß mit Pivot; A wird kopiert
  const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / d; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-12));
}
function diagInv(A) {       // Diagonale der Inversen (für die Unsicherheit)
  const n = A.length;
  return A.map((_, i) => { const e = new Array(n).fill(0); e[i] = 1; return loese(A, e)[i]; });
}

/** Lernt aus den Beispielen eines Sees. Gibt β je Merkmal (log), Unsicherheit und das Grundniveau. */
export function lerne(liste) {
  const L = liste.filter(x => x.wetter && x.h >= MIN_STUNDEN);
  const P = N + 1;                                  // [a, β_1..β_N]
  const gesamtB = L.reduce((s, x) => s + x.bisse, 0), gesamtH = L.reduce((s, x) => s + x.h, 0);
  const a0 = Math.log((gesamtB + 0.5) / (gesamtH + 1));
  let w = [a0].concat(new Array(N).fill(0));
  const prec = [1 / (A_SD * A_SD)].concat(new Array(N).fill(1 / (PRIOR_SD * PRIOR_SD)));
  const mitte = [a0].concat(new Array(N).fill(0));
  let H = null;
  for (let it = 0; it < 25; it++) {
    const g = w.map((wi, i) => -prec[i] * (wi - mitte[i]));
    H = w.map((_, i) => w.map((__, j) => (i === j ? prec[i] : 0)));
    for (const x of L) {
      const z = [1].concat(x.x);
      const eta = w[0] + K * (x.roh - 2) + x.x.reduce((s, v, i) => s + v * w[i + 1], 0) + Math.log(x.h);
      const mu = Math.exp(Math.min(eta, 30));
      for (let i = 0; i < P; i++) { if (!z[i]) continue; g[i] += z[i] * (x.bisse - mu); for (let j = 0; j < P; j++) if (z[j]) H[i][j] += mu * z[i] * z[j]; }
    }
    const schritt = loese(H, g);
    w = w.map((wi, i) => wi + schritt[i]);
    if (Math.max(...schritt.map(Math.abs)) < 1e-6) break;
  }
  const sd = diagInv(H).map(v => Math.sqrt(Math.max(v, 0)));
  return { a: w[0], beta: w.slice(1), sd: sd.slice(1), n: L.length, stunden: gesamtH, bisse: gesamtB };
}

/** Was Krisiu je Merkmal gelernt hat – in Sternen, mit Belegen und Stufe. */
export function gelernt(modell, liste, art) {
  const L = liste.filter(x => x.wetter && x.h >= MIN_STUNDEN);
  return MERKMALE.map((m, i) => {
    const mit = L.filter(x => x.x[i] > 0);
    const stunden = mit.reduce((s, x) => s + x.h * x.x[i], 0);
    const delta = Math.max(-1, Math.min(1, modell.beta[i] / K));
    const z = modell.sd[i] ? Math.abs(modell.beta[i]) / modell.sd[i] : 0;
    const stufe = mit.length < 2 || stunden < 6 ? 'zuWenig' : Math.abs(delta) < 0.25 ? 'bestaetigt' : modell.n >= 4 && z >= 2 ? 'deutlich' : 'tendenz';
    return { key: m.key, name: m.name, lage: m.lage, basis: basisVon(m, art), delta, bei: basisVon(m, art) + delta, ansitze: mit.length, stunden, stufe };
  }).filter(g => g.ansitze > 0);
}

/** Persönliche Sterne für einen Tag (Merkmale aus tagMerkmale). Unter AB_PERSOENLICH Ansitzen: wie allgemein. */
export function persoenlich(modell, tag) {
  if (!tag) return null;
  if (!modell || modell.n < AB_PERSOENLICH) return { roh: tag.roh, sterne: tag.sterne, gleich: true };
  const roh = tag.roh + MERKMALE.reduce((s, _, i) => s + tag.x[i] * Math.max(-1, Math.min(1, modell.beta[i] / K)), 0);
  const sterne = Math.max(1, Math.min(5, Math.round(roh)));
  return { roh, sterne, gleich: sterne === tag.sterne };
}

/** Lag Krisiu richtig? Feste, nachvollziehbare Regeln (kein Bauchgefühl). */
export function urteil(sterne, x) {
  if (!x.wetter) return 'ohneWetter';
  if (x.h < MIN_STUNDEN) return 'kurz';
  const gut = x.bisse / x.h >= 1 / 6;               // mindestens ein Biss je 6 Stunden
  if (sterne >= 4) return gut ? 'passt' : x.bisse === 0 ? 'daneben' : 'knapp';
  if (sterne <= 1) return gut ? 'daneben' : 'passt';   // Grundwert 2 = normaler Tag (seit 29.11.)
  return 'passt';
}

/** Rückblick: allgemein und – ohne den Ansitz selbst gelernt (fair) – persönlich. */
export function rueckblick(liste) {
  return liste.map(x => {
    const allg = x.wetter ? urteil(x.sterne, x) : 'ohneWetter';
    let pers = null;
    if (x.wetter && x.h >= MIN_STUNDEN) {
      const ohne = lerne(liste.filter(y => y !== x));
      const p = persoenlich(ohne, { roh: x.roh, sterne: x.sterne, x: x.x });
      if (!p.gleich) pers = { sterne: p.sterne, urteil: urteil(p.sterne, x) };
    }
    return { x, allg, pers };
  });
}

/** Lernstand-Wort für die Oberfläche. */
export const stand = n => (n < AB_PERSOENLICH ? 'zuschauen' : n < SICHER ? 'lernen' : 'kennen');
