// Ruten eines Ansitzes auf der Karte: wo jede Rute lag (auch vor dem Umlegen). Gebraucht von der Biss-Karte und der Auswertung.
import { seeRahmen } from '../ui/karte.js';
import { rutenVon } from '../ui/daten.js';

export const FARBEN = ['#7ee0ff', '#ff8a3d', '#c792ff', '#ffd21e', '#ff5fa2', '#9dff7a'];
export const KW = 342, KH = 300;
const f1 = v => Math.round(v * 10) / 10;
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Lagen aller Ruten (für die Karte) und eine Zeile je Rute (für Listen).
 *  Jede Lage: Nummer, Farbe, alt (vor dem Umlegen), zeit („bis 18:05“ / „ab 18:05“, nur wenn die Rute umgelegt wurde), vonTs/bisTs. */
export function rutenLagen(s) {
  const liste = [], linien = [];
  if (!s) return { liste, linien };
  const verlauf = s.rodSetupsVerlauf || [];
  const uhr = t => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ms = t => (t ? Date.parse(t) : null);
  rutenVon(s).forEach(r => {
    const farbe = FARBEN[(r.nr - 1) % FARBEN.length], kurz = 'R' + r.nr;
    const alt = verlauf.filter(x => x.nr === r.nr).sort((p, q) => (ms(p.bis) || 0) - (ms(q.bis) || 0));
    const alle = alt.concat([r]);
    // Plätze nacheinander; blieb die Rute liegen (nur Köder oder Montage geändert), ist das derselbe Platz
    const lagen = [];
    alle.forEach((x, k) => {
      if (x.kx == null) return;
      const vonTs = ms(x.seit) || (k > 0 ? ms(alle[k - 1].bis) : null) || s.startTs, bisTs = ms(x.bis);
      const l = lagen[lagen.length - 1];
      if (l && Math.hypot(l.x - x.kx, l.y - x.ky) < 1 && (!l.bisTs || Math.abs(l.bisTs - vonTs) < 60000)) l.bisTs = bisTs;
      else lagen.push({ x: x.kx, y: x.ky, vonTs, bisTs });
    });
    // Kurz nach dem Ablegen noch einmal verschoben (unter 15 Minuten)? Das ist eine Korrektur, kein Umlegen – der erste Platz zählt nicht.
    for (let k = 0; k < lagen.length - 1;) {
      if (lagen[k].bisTs && lagen[k].bisTs - lagen[k].vonTs < 15 * 60000) { lagen[k + 1].vonTs = lagen[k].vonTs; lagen.splice(k, 1); } else k++;
    }
    lagen.forEach(l => {
      const zeit = lagen.length < 2 ? '' : l.bisTs ? 'bis ' + uhr(l.bisTs) : 'ab ' + uhr(l.vonTs);
      linien.push({ x: l.x, y: l.y, farbe, nr: r.nr, alt: !!l.bisTs, zeit, vonTs: l.vonTs, bisTs: l.bisTs, text: kurz + (zeit ? ' ' + zeit : '') });
    });
    const spots = alle.map(x => x.spot).filter(Boolean);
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

/** Marke einer Rute: Kästchen mit ihrer Nummer. Aktueller Platz gefüllt, Platz vor dem Umlegen nur umrandet. */
export function rutenMarke(lx, ly, l) {
  return `<rect x="${f1(lx - 8)}" y="${f1(ly - 8)}" width="16" height="16" rx="3" fill="${l.alt ? '#000000' : l.farbe}" stroke="${l.alt ? l.farbe : '#000000'}" stroke-width="${l.alt ? 2 : 1.5}"></rect>`
    + `<text x="${f1(lx)}" y="${f1(ly + 4.5)}" fill="${l.alt ? l.farbe : '#000000'}" font-family="Barlow Condensed, sans-serif" font-size="13" font-weight="700" text-anchor="middle">${l.nr}</text>`;
}

/** Angelplatz, gestrichelte Linien und Marken der Ruten. Wurde eine Rute umgelegt, steht „bis 18:05“ / „ab 18:05“ direkt an der Marke –
 *  aber nur, wenn dort Platz ist (die Nummer in der Marke sagt immer, welche Rute es ist). */
export function rutenZeichnung(platz, linien, X, Y, hoehe = KH) {
  const o = [];
  const pn = platz ? (platz.name || 'Angelplatz').split(' (')[0] : '';
  const px = platz ? X(platz.x) : 0, py = platz ? Y(platz.y) : 0;
  const belegt = linien.map(l => [X(l.x) - 10, Y(l.y) - 10, X(l.x) + 10, Y(l.y) + 10]);
  if (platz) belegt.push([px - 12 - pn.length * 6.4, py - 9, px + 8, py + 9]);
  const drin = k => k[0] >= 2 && k[2] <= KW - 2 && k[1] >= 2 && k[3] <= hoehe - 2;
  const frei = k => drin(k) && !belegt.some(q => k[0] < q[2] && k[2] > q[0] && k[1] < q[3] && k[3] > q[1]);
  if (platz) linien.forEach(l => o.push(`<path d="M${px} ${py}L${X(l.x)} ${Y(l.y)}" stroke="${l.farbe}" stroke-width="1.8" stroke-dasharray="6 5" fill="none" opacity="${l.alt ? 0.5 : 1}"></path>`));
  linien.forEach(l => {
    const lx = X(l.x), ly = Y(l.y);
    o.push(rutenMarke(lx, ly, l));
    if (!l.zeit) return;
    const tw = l.zeit.length * 5.8 + 6;
    const lagen = [['start', lx + 12, ly + 4.5, [lx + 10, ly - 8, lx + 12 + tw, ly + 8]], ['end', lx - 12, ly + 4.5, [lx - 12 - tw, ly - 8, lx - 10, ly + 8]],
      ['middle', lx, ly + 23, [lx - tw / 2, ly + 11, lx + tw / 2, ly + 27]], ['middle', lx, ly - 13, [lx - tw / 2, ly - 26, lx + tw / 2, ly - 10]],
      ['start', lx + 10, ly - 11, [lx + 8, ly - 24, lx + 10 + tw, ly - 8]], ['end', lx - 10, ly - 11, [lx - 10 - tw, ly - 24, lx - 8, ly - 8]],
      ['start', lx + 10, ly + 21, [lx + 8, ly + 9, lx + 10 + tw, ly + 25]], ['end', lx - 10, ly + 21, [lx - 10 - tw, ly + 9, lx - 8, ly + 25]]];
    const g = lagen.find(k => frei(k[3]));
    if (!g) return;
    belegt.push(g[3]);
    o.push(`<text x="${f1(g[1])}" y="${f1(g[2])}" fill="${l.farbe}" stroke="#000000" stroke-width="3" paint-order="stroke" font-family="Barlow Condensed, sans-serif" font-size="12.5" font-weight="700" text-anchor="${g[0]}">${esc(l.zeit)}</text>`);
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
