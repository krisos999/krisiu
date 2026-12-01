// Ruten eines Ansitzes auf der Karte: wo jede Rute lag (auch vor dem Umlegen). Gebraucht von der Biss-Karte und der Auswertung.
import { seeRahmen } from '../ui/karte.js';
import { rutenVon } from '../ui/daten.js';

export const FARBEN = ['#7ee0ff', '#ff8a3d', '#c792ff', '#ffd21e', '#ff5fa2', '#9dff7a'];
export const KW = 342, KH = 300;
const f1 = v => Math.round(v * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Lagen aller Ruten (für die Karte) und eine Zeile je Rute (für Listen). */
export function rutenLagen(s) {
  const liste = [], linien = [];
  if (!s) return { liste, linien };
  const verlauf = s.rodSetupsVerlauf || [];
  const uhr = t => new Date(t).getHours();
  rutenVon(s).forEach(r => {
    const farbe = FARBEN[(r.nr - 1) % FARBEN.length], kurz = 'R' + r.nr;
    const alt = verlauf.filter(x => x.nr === r.nr);
    const lagen = alt.concat([r]).filter(x => x.kx != null);
    lagen.forEach(x => linien.push({ x: x.kx, y: x.ky, farbe, text: lagen.length < 2 ? kurz : x.bis ? kurz + ' bis ' + uhr(x.bis) + ' Uhr' : kurz + ' ab ' + uhr(x.seit) + ' Uhr' }));
    const spots = alt.concat([r]).map(x => x.spot).filter(Boolean);
    const letzte = alt.length ? alt[alt.length - 1].bis : null;
    liste.push({ kurz, farbe, name: 'Rute ' + r.nr + (spots.length ? ' · ' + [...new Set(spots)].join(' → ') : ''),
      info: letzte ? 'umgelegt am ' + new Date(letzte).getDate() + '.' + (new Date(letzte).getMonth() + 1) + '. um ' + new Date(letzte).getHours() + ' Uhr'
        : [(r.koeder || []).join(' + '), r.entfernungM ? r.entfernungM + ' m' : null].filter(Boolean).join(', ') || 'ohne Angaben' });
  });
  return { liste, linien };
}

/** Ausschnitt: der ganze See mit allen Punkten – oder mit nah = true nur die Ecke mit den Punkten (mindestens 45 % der Seebreite). */
export function ausschnitt(map, punkte, nah = false) {
  const pts = punkte.slice();
  const R = seeRahmen(map);
  if (!nah || !pts.length) pts.push([R.x, R.y], [R.x + R.w, R.y + R.h]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  let vx = Math.min(...xs), vy = Math.min(...ys), vw = Math.max(...xs) - vx, vh = Math.max(...ys) - vy;
  const rand = nah ? Math.max(22, vw * 0.35, vh * 0.35) : 22;
  vx -= rand; vy -= rand; vw += 2 * rand; vh += 2 * rand;
  const mind = nah ? R.w * 0.45 : Math.min(map.w, 300); if (vw < mind) { vx -= (mind - vw) / 2; vw = mind; }
  const ziel = KH / KW;
  if (vh / vw < ziel) { const n = vw * ziel; vy -= (n - vh) / 2; vh = n; } else { const n = vh / ziel; vx -= (n - vw) / 2; vw = n; }
  if (vw > map.w && vh > map.h) { const k = Math.min(vw / map.w, vh / map.h); vw /= k; vh /= k; }
  vx = Math.max(Math.min(0, map.w - vw), Math.min(Math.max(0, map.w - vw), vx)); vy = Math.max(Math.min(0, map.h - vh), Math.min(Math.max(0, map.h - vh), vy));
  return { vx, vy, vw, vh, sc: KW / vw };
}

/** Angelplatz, gestrichelte Linien und Marken der Ruten. Die Namen weichen einander aus: unter, über, rechts oder links der Marke. */
export function rutenZeichnung(platz, linien, X, Y, hoehe = KH) {
  const o = [];
  const pn = platz ? (platz.name || 'Angelplatz').split(' (')[0] : '';
  const px = platz ? X(platz.x) : 0, py = platz ? Y(platz.y) : 0;
  const belegt = linien.map(l => [X(l.x) - 8, Y(l.y) - 8, X(l.x) + 8, Y(l.y) + 8]);
  if (platz) belegt.push([px - 12 - pn.length * 6.4, py - 9, px + 8, py + 9]);
  const drin = k => k[0] >= 2 && k[2] <= KW - 2 && k[1] >= 2 && k[3] <= hoehe - 2;
  const decke = k => belegt.reduce((m, q) => m + Math.max(0, Math.min(k[2], q[2]) - Math.max(k[0], q[0])) * Math.max(0, Math.min(k[3], q[3]) - Math.max(k[1], q[1])), 0);
  linien.forEach(l => {
    const lx = X(l.x), ly = Y(l.y), tw = l.text.length * 6.2 + 6;
    const mitte = (dy) => ['middle', lx, ly + dy, [lx - tw / 2, ly + dy - 12, lx + tw / 2, ly + dy + 4]];
    const seite = (r, dy) => r ? ['start', lx + 11, ly + dy + 4.5, [lx + 9, ly + dy - 8, lx + 11 + tw, ly + dy + 8]] : ['end', lx - 11, ly + dy + 4.5, [lx - 11 - tw, ly + dy - 8, lx - 9, ly + dy + 8]];
    const lagen = [mitte(26), mitte(-12), seite(1, 0), seite(0, 0), seite(1, -16), seite(0, -16), seite(1, 16), seite(0, 16), mitte(42), mitte(-28), seite(1, -32), seite(0, -32), seite(1, 32), seite(0, 32), mitte(58), mitte(-44)].filter(k => drin(k[3]));
    const g = lagen.find(k => !decke(k[3])) || lagen.slice().sort((p, q) => decke(p[3]) - decke(q[3]))[0] || mitte(26);
    belegt.push(g[3]);
    if (platz) o.push(`<path d="M${px} ${py}L${lx} ${ly}" stroke="${l.farbe}" stroke-width="1.8" stroke-dasharray="6 5" fill="none"></path>`);
    o.push(`<rect x="${f1(lx - 5)}" y="${f1(ly - 5)}" width="10" height="10" rx="2" fill="#000000" stroke="${l.farbe}" stroke-width="2"></rect>`,
      `<text x="${f1(g[1])}" y="${f1(g[2])}" fill="${l.farbe}" stroke="#000000" stroke-width="3" paint-order="stroke" font-family="Barlow Condensed, sans-serif" font-size="12.5" font-weight="700" text-anchor="${g[0]}">${esc(l.text)}</text>`);
  });
  if (platz) o.push(`<circle cx="${px}" cy="${py}" r="6" fill="#ece8dc" stroke="#000000" stroke-width="2"></circle>`,
    `<text x="${f1(px - 10)}" y="${f1(py + 4)}" fill="#ece8dc" stroke="#000000" stroke-width="3" paint-order="stroke" font-family="Barlow, sans-serif" font-size="12" font-weight="600" text-anchor="end">${esc(pn)}</text>`);
  return o;
}

/** Fertige Karte „Deine Ruten“ für die Auswertung: Luftbild, Angelplatz, Ruten. */
export function rutenKarteHtml(map, platz, linien) {
  const v = ausschnitt(map, linien.map(l => [l.x, l.y]).concat(platz ? [[platz.x, platz.y]] : []), true);   // nah heran: die Ecke mit den Ruten
  const X = x => f1((x - v.vx) * v.sc), Y = y => f1((y - v.vy) * v.sc);
  const quelle = (map.source || '').split(' · ')[0];
  return `<svg width="${KW}" height="${KH}" viewBox="${f1(v.vx)} ${f1(v.vy)} ${f1(v.vw)} ${f1(v.vh)}" preserveAspectRatio="xMidYMid slice" style="position: absolute; left: 0; top: 0" aria-hidden="true">`
    + `<image href="${map.image}" x="0" y="0" width="${map.w}" height="${map.h}" preserveAspectRatio="none"></image>`
    + `<rect x="${f1(v.vx)}" y="${f1(v.vy)}" width="${f1(v.vw)}" height="${f1(v.vh)}" fill="#000000" fill-opacity="0.15"></rect></svg>`
    + `<svg width="${KW}" height="${KH}" viewBox="0 0 ${KW} ${KH}" style="position: absolute; left: 0; top: 0" aria-hidden="true">${rutenZeichnung(platz, linien, X, Y).join('')}</svg>`
    + (quelle ? `<span style="position: absolute; right: 10px; top: 8px; font-size: 9.5px; color: rgba(236,232,220,0.8); text-shadow: 0 0 3px #000">${esc(quelle)}</span>` : '');
}
