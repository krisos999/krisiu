// Wetter-Symbole für „Tag für Tag“ (Planen): Wetter des Tages, Mondphase der Nacht, starker Wind.
// Eigene, einfache Formen (24er-Raster, bis zu drei Ebenen) – keine fremden Icon-Sätze. Gleiche Wetter-Regeln wie der
// bewegte Hintergrund in „Planen: ein Tag“ (wetterArt aus dem Entwurf).

import macheT from '../vorlagen/PlanTag.logik.js';
import { moonAt } from '../core/astro.js';

const REGEL = new (macheT(class { }))();
const GELB = '#ffd21e', GRAU = '#a39f93', DUNKEL = '#6e6a60', BLAU = '#6fb4ff', WEISS = '#ece8dc', ROT = '#ff8a8a';
const WOLKE = 'M7 18a4.2 4.2 0 0 1-.5-8.37A5.6 5.6 0 0 1 17.3 9.2 4.4 4.4 0 0 1 17.6 18H7z';
const WOLKE_HOCH = 'M7 14a4.2 4.2 0 0 1-.5-8.37A5.6 5.6 0 0 1 17.3 5.2 4.4 4.4 0 0 1 17.6 14H7z';
const kreis = (x, y, r) => `M${x} ${y - r}a${r} ${r} 0 1 0 0.01 0z`;
const ebene = (a = '', af = 'none', as = 'none') => ({ d: a, f: af, s: as });

/** Formen je Symbol: [Ebene a, b, c] mit Pfad, Füllung, Linie. */
export const FORMEN = {
  sonne: [ebene(kreis(12, 12, 4.4), GELB), ebene('M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M5.1 18.9l1.7-1.7M17.2 6.8l1.7-1.7', 'none', GELB), ebene()],
  wolkig: [ebene(kreis(8.6, 8.4, 3.4), GELB), ebene('M8.6 2.2v1.6M2.4 8.4H4M4.2 4l1.1 1.1M13 4l-1.1 1.1', 'none', GELB), ebene('M9 20a3.7 3.7 0 0 1-.4-7.38A5 5 0 0 1 17.9 11.6 4.2 4.2 0 0 1 18.1 20H9z', GRAU)],
  bedeckt: [ebene('M5.5 13a3.4 3.4 0 0 1-.3-6.78A4.6 4.6 0 0 1 13.6 5 3.6 3.6 0 0 1 14.6 12', DUNKEL), ebene(WOLKE.replace('M7 18', 'M8 19').replace('H7z', 'H8z'), GRAU), ebene()],
  regen: [ebene(WOLKE_HOCH, GRAU), ebene('M8 16.5l-1.3 4M12.4 16.5l-1.3 4M16.8 16.5l-1.3 4', 'none', BLAU), ebene()],
  schneeregen: [ebene(WOLKE_HOCH, GRAU), ebene('M8.6 16.5l-1.3 4', 'none', BLAU), ebene('M15.4 16v4.4M13.5 17.1l3.8 2.2M13.5 19.3l3.8-2.2', 'none', WEISS)],
  schnee: [ebene(WOLKE_HOCH, GRAU), ebene('M8.4 16v4.4M6.5 17.1l3.8 2.2M6.5 19.3l3.8-2.2', 'none', WEISS), ebene('M16 16v4.4M14.1 17.1l3.8 2.2M14.1 19.3l3.8-2.2', 'none', WEISS)],
  wind: [ebene('M3 8.4h9.6a2.7 2.7 0 1 0-2.7-2.7', 'none', WEISS), ebene('M3 12.4h13.8a2.9 2.9 0 1 1-2.9 2.9', 'none', WEISS), ebene('M3 16.4h6.5', 'none', WEISS)]
};
const WORT = { sonne: 'sonnig', wolkig: 'wolkig', bedeckt: 'bedeckt', regen: 'Regen', schneeregen: 'Schneeregen', schnee: 'Schnee' };

/** Beleuchteter Teil des Mondes als Pfad (Mitte 12/12, Radius r). phase 0 = Neumond, 0,5 = Vollmond. */
export function mondPfad(phase, r = 8.2) {
  const p = ((phase % 1) + 1) % 1, c = 12, oben = c - r, unten = c + r;
  if (p < 0.03 || p > 0.97) return '';
  if (Math.abs(p - 0.5) < 0.03) return kreis(c, c, r);
  const rx = Math.abs(r * Math.cos(2 * Math.PI * p)).toFixed(2);
  return p < 0.5
    ? `M${c} ${oben}A${r} ${r} 0 0 1 ${c} ${unten}A${rx} ${r} 0 0 ${p < 0.25 ? 0 : 1} ${c} ${oben}z`
    : `M${c} ${oben}A${r} ${r} 0 0 0 ${c} ${unten}A${rx} ${r} 0 0 ${p > 0.75 ? 1 : 0} ${c} ${oben}z`;
}
/** Kurzer Name der Mondphase für die Zeile. */
export function mondWort(p, illum) {
  const pr = Math.round(illum * 100);
  if (p < 0.03 || p > 0.97 || illum < 0.03) return 'Neumond';
  if (Math.abs(p - 0.5) < 0.03 || illum > 0.97) return 'Vollmond';
  if (Math.abs(p - 0.25) < 0.03) return 'erstes Viertel';
  if (Math.abs(p - 0.75) < 0.03) return 'letztes Viertel';
  return (p < 0.5 ? 'zunehmend ' : 'abnehmend ') + pr + ' %';
}

const symbol = (formen, text, aria, farbe = WEISS, g = 22) => {
  const [a, b, c] = formen;
  return { text, aria, farbe, g, a: a.d, af: a.f, as: a.s, b: b.d, bf: b.f, bs: b.s, c: c.d, cf: c.f, cs: c.s };
};

/** Symbole für einen Tag: Wetter (immer, wenn Werte da sind), Mond der Nacht (immer), starker Wind (nur wenn stark). */
export function tagSymbole(t, tagMs) {
  const out = [];
  const w = t ? REGEL.wetterArt(t) : null;
  if (w) {
    const mm = t && typeof t.regen === 'number' ? t.regen : 0;
    const text = WORT[w.art] + (w.art === 'regen' || w.art === 'schneeregen' || w.art === 'schnee' ? ' ' + String(Math.round(mm * 10) / 10).replace('.', ',') + ' mm' : '');
    out.push(symbol(FORMEN[w.art], text, 'Wetter: ' + text));
  }
  const m = moonAt(tagMs + 22 * 3600e3);
  const mw = mondWort(m.phase, m.illum);
  // Wunsch des Anglers (29.11.): beim Mond nur das Symbol, etwas größer – der Name steht nur im Vorlese-Text
  out.push(symbol([ebene(kreis(12, 12, 8.2), '#2e2e2e', DUNKEL), ebene(mondPfad(m.phase), WEISS), ebene()], '', 'Mond in der Nacht: ' + mw.replace('%', 'Prozent beleuchtet'), WEISS, 28));
  const kmh = t && typeof t.windKmh === 'number' ? t.windKmh : 0, boe = t && typeof t.boeen === 'number' ? t.boeen : 0;
  if (kmh >= 20 || boe >= 50) {
    const sturm = kmh >= 40 || boe >= 75, farbe = sturm ? ROT : WEISS;
    const formen = FORMEN.wind.map(e => ebene(e.d, e.f, sturm ? ROT : e.s));
    const text = sturm ? 'Sturm, ' + (boe >= 75 ? 'Böen ' + Math.round(boe) : Math.round(kmh)) + ' km/h' : boe >= 50 ? 'Böen ' + Math.round(boe) + ' km/h' : 'Wind ' + Math.round(kmh) + ' km/h';
    out.push(symbol(formen, text, (sturm ? 'Sturm' : 'Starker Wind') + ': im Mittel ' + Math.round(kmh) + ' km/h' + (boe ? ', Böen bis ' + Math.round(boe) + ' km/h' : ''), farbe));
  }
  return out;
}
