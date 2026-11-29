// Krisius Ruten-Tipp: Wo würde er die Ruten legen – und warum?
// Er rät NUR aus dem, was auf dem Handy liegt: deine Spots und Kanten (Startdatei oder selbst angelegt), deine Regeln je
// Gewässer, deine Bisse mit Spot, der Wind und das Wetter des Tages. Jeder Grund sagt, worauf er beruht.
// Kennt er an einem See keine Spots, nennt er keine Stelle, sondern nur das Ufer, auf das der Wind drückt.
import { isNum } from '../core/util.js';
import { abstand as weite, wurfweite } from '../core/karte.js';
import { R8, RICHTUNG_NAME, uferSeiten, seitenName, abstand as zumUfer } from '../seiten/ufer.js';

export const LAGE_WORT = { kalt: 'kalt und stabil', mild: 'mild', normal: 'durchwachsen' };
const WEIT_M = 140;          // weiter wirft kaum einer – ab hier steht „eher mit Boot“ dabei (kein Abzug: am ACW wurde so weit draußen gefangen)
const WIND_M = 90;           // so nah am Windufer gilt eine Stelle als „Wind drückt hierher“
const NAH_M = 25;            // zwei Ruten liegen nie enger zusammen
const BISS_M = 30;           // ein Biss zählt zu einer Stelle, wenn er so nah dran war
const komma = v => String(v).replace('.', ',');

/** Lage des Tages wie in der Planung: kalt (stabil), mild oder dazwischen. */
export function lageVon(t, b) {
  if (!t) return 'normal';
  const mild = isNum(t.nachtMin) && t.nachtMin >= 4;
  const front = b && b.druckAenderung != null && b.druckAenderung <= -1.5;
  if ((b && b.kaltStabil) || (isNum(t.nachtMin) && t.nachtMin < 2 && !front)) return 'kalt';
  return mild ? 'mild' : 'normal';
}

/** „2,0–2,5 m“, „bis 4,0 m“, „oben 1,0 m“ → Tiefe in Metern (Mitte, bei „bis“ der tiefste Wert). */
export function tiefeAus(text) {
  const z = String(text || '').match(/\d+(?:[.,]\d+)?/g);
  if (!z) return null;
  const n = z.map(x => parseFloat(x.replace(',', '.'))).filter(isNum);
  if (!n.length) return null;
  return /bis/i.test(text) ? Math.max(...n) : n.reduce((s, x) => s + x, 0) / n.length;
}

/** Was sagt deine Regel zu dieser Stelle? +1 = genannt, −1 = „meiden“ oder „Sommerzone“, 0 = nichts. */
function regelSagt(text, name) {
  if (!text || !name) return 0;
  let erg = 0;
  String(text).split(/(?<=[.!?])\s+/).forEach(satz => {
    if (!satz.toLowerCase().includes(name.toLowerCase())) return;
    erg = /meiden|sommerzone/i.test(satz) ? Math.min(erg, -1) : Math.max(erg, 1);
  });
  return erg;
}

/** Stellen, die Krisiu kennt: deine Spots, dazu Kanten aus dem Kanten-Finder (nahe Kanten hängen am Spot) und die Hot Spots
 *  (Kanten, Kuppen, Löcher, Rinnen aus deinem Echolot), soweit dort noch keine Stelle liegt. Bereiche zählen nicht mehr (28.11.). */
function stellen(spots, kanten, hot) {
  const S = (spots || []).filter(s => isNum(s.x) && isNum(s.y) && s.kind !== 'bereich').map(s => ({
    x: s.x, y: s.y, name: s.name || 'Spot', tiefe: tiefeAus(s.depthText), tiefeText: s.depthText || null, grund: s.ground || null,
    notiz: s.note || '', kante: /kante|rinne|kuppe/i.test(s.name || '') ? { text: null } : null, ids: []
  }));
  ((kanten && kanten.punkte) || []).filter(k => isNum(k.x) && isNum(k.y)).forEach(k => {
    const info = { text: isNum(k.sprung) ? k.sprung + ' cm Sprung' + (isNum(k.a) && isNum(k.b) ? ' (' + komma(k.a) + ' auf ' + komma(k.b) + ' m)' : '') : null, mal: k.mal || null };
    const nah = S.map(s => ({ s, d: Math.hypot(s.x - k.x, s.y - k.y) })).sort((a, b) => a.d - b.d)[0];
    if (nah && nah.d <= 20) { nah.s.kante = nah.s.kante && nah.s.kante.text ? nah.s.kante : info; nah.s.ids.push(k.id); if (!isNum(nah.s.tiefe) && isNum(k.b)) nah.s.tiefe = k.b; return; }
    S.push({ x: k.x, y: k.y, name: (k.id ? k.id + ' · ' : '') + (k.name || 'Kante'), tiefe: isNum(k.b) ? k.b : null, tiefeText: isNum(k.b) ? (isNum(k.a) ? komma(k.a) + '–' : '') + komma(k.b) + ' m' : null,
      grund: null, notiz: k.notiz || '', kante: info, ids: [k.id] });
  });
  ((hot && hot.punkte) || []).filter(p => isNum(p.x) && isNum(p.y)).forEach(p => {
    if (S.some(s => Math.hypot(s.x - p.x, s.y - p.y) <= 20)) return;
    const m = /\bm$/.test(p.kurz || '') ? tiefeAus(p.kurz) : null;   // „5,1→8,1 m“, „9,9 m“ – Zentimeter sind Höhen, keine Tiefen
    S.push({ x: p.x, y: p.y, name: p.text || p.art, tiefe: m, tiefeText: null, grund: null, notiz: '', kante: null, hot: p.text || p.art, ids: [] });
  });
  return S;
}

/** Gilt der Tipp aus dem Kanten-Finder heute? Sein Kopf sagt, wofür er gedacht ist („kalte Tage mit Nordost“). */
function kantenTippGilt(kanten, lage, wind) {
  const kopf = (kanten && kanten.tippKopf || '').toLowerCase();
  if (!kopf || !kanten.tipp) return false;
  const l = /kalt/.test(kopf) ? 'kalt' : /mild/.test(kopf) ? 'mild' : null;
  const w = /nordost/.test(kopf) ? ['N', 'NO', 'O'] : /südwest/.test(kopf) ? ['S', 'SW', 'W'] : null;
  return (!l || l === lage) && (!w || w.includes(wind));
}

/**
 * Der Tipp. Eingaben: map (Karte mit Ufer), spots, kanten (map.kanten), tipps (lake.tipps), platz (Angelplatz oder null),
 * lage ('kalt' | 'mild' | 'normal'), wind ('SW' …) und windKmh, bisse ([{x, y, fang, wd}]), n (Zahl der Ruten).
 * Ergebnis: { ruten: [{ nr, x, y, name, tiefeText, m, weit, gruende: [..], warn }], windUfer, auf: [Ufer-Abschnitte], ohneStellen, regel, gemieden }.
 */
export function rutenTipp({ map, spots, kanten, hot = null, tipps, platz, lage = 'normal', wind = null, windKmh = null, bisse = [], n = 2 }) {
  const mitWind = !!wind && R8.includes(wind) && (!isNum(windKmh) || windKmh >= 6);
  const seiten = map && mitWind ? uferSeiten(map, wind) : { auf: [], lee: [] };
  const windUfer = seiten.auf.length ? seitenName(map, seiten.auf) : null;
  const S = stellen(spots, kanten, hot);
  if (!S.length) return { ruten: [], windUfer, auf: seiten.auf, ohneStellen: true, mitWind };

  const regel = tipps && (tipps[lage] || tipps.normal || tipps.kalt) || '';
  const kTipp = kantenTippGilt(kanten, lage, wind) ? kanten.tipp : '';
  const tiefen = S.map(s => s.tiefe).filter(isNum), tMin = Math.min(...tiefen), tMax = Math.max(...tiefen);

  S.forEach(s => {
    const G = [];                                        // Gründe mit Gewicht
    let p = 0;
    // 1) Deine Regel für diese Lage
    const r = regelSagt(regel, s.name);
    if (r > 0) { p += 3; G.push([3, `Deine Regel für ${lage === 'normal' ? 'solche' : LAGE_WORT[lage].split(' ')[0] + 'e'} Tage nennt diese Stelle.`]); }
    if (r < 0) { p -= 2.5; s.gegen = 'Deine Regel sagt: heute eher meiden.'; }
    if (kTipp && s.ids.some(id => new RegExp('\\b' + id + '\\b').test(kTipp))) { p += 2.5; G.push([2.5, 'Dein Kanten-Tipp für solche Tage nennt ' + s.ids.filter(id => new RegExp('\\b' + id + '\\b').test(kTipp)).join(' und ') + '.']); }
    // 2) Deine Bisse hier
    const hier = bisse.filter(b => isNum(b.x) && Math.hypot(b.x - s.x, b.y - s.y) <= BISS_M);
    if (hier.length) {
      const f = hier.filter(b => b.fang).length, beiWind = wind ? hier.filter(b => b.wd === wind).length : 0;
      p += Math.min(3, 0.6 * hier.length) + (beiWind ? 0.5 : 0);
      G.push([2.8, `${hier.length} ${hier.length === 1 ? 'Biss' : 'Bisse'} hattest du hier` + (f ? `, davon ${f} ${f === 1 ? 'Fang' : 'Fänge'}` : '') + (beiWind ? ` – ${beiWind} bei ${wind}-Wind` : '') + '.']);
    }
    // 3) Wind
    if (mitWind && seiten.auf.length) {
      const dA = zumUfer(seiten.auf, s.x, s.y), dL = seiten.lee.length ? zumUfer(seiten.lee, s.x, s.y) : Infinity;
      if (dA < dL && dA <= WIND_M) { p += lage === 'mild' ? 1.5 : 1; G.push([lage === 'mild' ? 1.6 : 1.1, `Wind aus ${RICHTUNG_NAME[wind]} drückt auf dieses Ufer.`]); s.wind = 'auf'; }
      else if (dL < dA && dL <= WIND_M) { if (lage === 'mild') p -= 0.5; s.wind = 'lee'; }
    }
    // 4) Tiefe nach Lage (Faustregel)
    if (isNum(s.tiefe) && tMax > tMin) {
      const rel = (s.tiefe - tMin) / (tMax - tMin), tt = s.tiefeText || komma(Math.round(s.tiefe * 10) / 10) + ' m';
      if (lage === 'kalt') { p += 2 * rel; if (rel >= 0.6) G.push([1.5, `Tief (${tt}) – bei Kälte stehen sie eher tief. Faustregel.`]); }
      else if (lage === 'mild') { const pp = rel > 0.6 ? 0 : rel < 0.15 ? 0.5 : 1.5; p += pp; if (pp >= 1.5) G.push([1.2, `Mittlere Tiefe (${tt}) – an milden Tagen ziehen sie hoch. Faustregel.`]); }
      else { const pp = rel >= 0.3 && rel <= 0.85 ? 1.5 : 0.5; p += pp; if (pp >= 1.5) G.push([1, `Mittlere bis tiefe Lage (${tt}) – die sichere Wahl, wenn es weder kalt noch mild ist. Faustregel.`]); }
    }
    // 5) Struktur und Grund
    if (s.kante) { p += 1; G.push([0.9, s.kante.text ? 'Kante: ' + s.kante.text + '.' : 'Struktur am Grund – an Kanten ziehen sie entlang.']); }
    else if (s.hot) { p += 1; G.push([0.9, 'Hot Spot aus deinem Echolot: ' + s.hot + '.']); }
    if (s.grund === 'hart') { p += 0.5; G.push([0.5, 'Harter Grund.']); }
    // 6) Ehrlich bleiben: ungeprüfte Stellen
    if (/kein fang|ungeprüft/i.test(s.notiz)) { p -= 0.5; s.warn = 'Von dort gibt es noch keinen Fang – das wäre eine Test-Rute.'; }
    // 7) Entfernung vom Angelplatz
    s.m = platz ? wurfweite(platz, s) : null;
    s.weit = isNum(s.m) && s.m > WEIT_M;
    s.punkte = p; s.gruende = G.sort((a, b) => b[0] - a[0]).map(g => g[1]);
  });

  const wahl = [];
  S.filter(s => !s.gegen).sort((a, b) => b.punkte - a.punkte).forEach(s => {
    if (wahl.length < n && wahl.every(w => Math.hypot(w.x - s.x, w.y - s.y) >= NAH_M)) wahl.push(s);
  });
  return {
    ruten: wahl.map((s, i) => ({ nr: i + 1, x: s.x, y: s.y, name: s.name, tiefeText: s.tiefeText, m: s.m,
      gruende: (s.gruende.length ? s.gruende : ['Die beste der Stellen, die ich hier kenne – ein starker Grund fehlt mir aber.']).slice(0, 3), warn: s.warn || null, wind: s.wind || null, weit: !!s.weit })),
    windUfer, auf: seiten.auf, ohneStellen: false, mitWind, regel: regel || null, gemieden: S.filter(s => s.gegen).map(s => s.name)
  };
}

/** Punkt-Abstand für die Seite (Kartenmeter). */
export const meter = (a, b) => weite(a, b);
