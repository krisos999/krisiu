// Wetter (bis 21.12.2026 „Wind am See“): Temperatur, Luftdruck, Regen, Wind und Wolken als Zeitstrahl für 3 oder 7 Tage,
// darunter der Wind am See zur gewählten Stunde – welches Ufer er trifft, aus der Uferform der Startdatei.
import V from '../vorlagen/WindSee.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { isNum, DAY, HOUR } from '../core/util.js';
import { mapOf, spotsOf } from '../core/repo.js';
import { alleSeen, laufenderAnsitz, stundenFuer } from '../ui/daten.js';
import { zurueckZu } from '../ui/app.js';
import { uferSeiten, seitenName, abstand } from './ufer.js';
import { raster, grafik, stundeBei, stundeText, frontText, richtung, W as GW } from '../ui/wettergrafik.js';

const WINKEL = { N: 0, NO: 45, O: 90, SO: 135, S: 180, SW: 225, W: 270, NW: 315 };
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = v => Math.round(v * 10) / 10;
const W = 340;   // bündig in der Karte „Wind am See“
const zeitStil = an => "flex: 1; height: 40px; border-radius: 999px; cursor: pointer; font: " + (an ? '700' : '600') + " 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; " + (an ? 'border: 1px solid #ece8dc; background: #ece8dc; color: #000000' : 'border: 1px solid #444444; background: #141414; color: #ece8dc');
const chipAn = "height: 44px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; cursor: pointer";
const chipAus = "height: 44px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; cursor: pointer";
function ansicht(map, spots, platz) {
  const pts = spots.map(s => [s.x, s.y]).concat(platz ? [[platz.x, platz.y]] : []);
  const ufer = map.lines.filter(l => l.art === 'ufer').flatMap(l => l.pts);
  const basis = pts.concat(ufer);                                  // immer der ganze See, dazu Spots und Platz
  const xs = basis.map(p => p[0]), ys = basis.map(p => p[1]), rand = 22;
  let vx = Math.min(...xs) - rand, vy = Math.min(...ys) - rand, vw = Math.max(...xs) + rand - vx, vh = Math.max(...ys) + rand - vy;
  const H = Math.round(Math.max(150, Math.min(400, (W * vh) / vw + 70, Math.floor((W * map.h) / vw))));   // so hoch wie der See (plus Platz für den Kompass), nie höher als das Luftbild
  const ziel = H / W;
  if (vh / vw < ziel) { const n = vw * ziel; vy -= (n - vh) / 2; vh = n; } else { const n = vh / ziel; vx -= (n - vw) / 2; vw = n; }
  if (vh > map.h) { const nw = map.h / ziel; vx += (vw - nw) / 2; vw = nw; vh = map.h; vy = 0; }   // nie über das Luftbild hinaus (sonst schwarzer Rand)
  if (vw <= map.w) vx = Math.max(0, Math.min(map.w - vw, vx));
  if (vh <= map.h) vy = Math.max(0, Math.min(map.h - vh, vy));
  return { vx, vy, vw, vh, sc: W / vw, H };
}

class WindSee extends DCLogic {
  async componentDidMount() {
    const d = this.props.daten; if (!d) return;
    const a = new Date(); a.setHours(0, 0, 0, 0);
    const stunden = {};
    for (const x of d.seen) {
      if (!isNum(x.lake.lat)) continue;
      const h = await stundenFuer(x.lake, a.getTime(), a.getTime() + 7 * DAY).catch(() => ({ hours: [] }));
      stunden[x.lake.id] = h.hours || [];
      if (this.weg) return;
      this.setState({ stunden: Object.assign({}, stunden) });
    }
    this.setState({ stunden, geladen: true });
  }
  componentWillUnmount() { this.weg = true; }
  /** Grafik zeichnen; Finger drauf oder darüber ziehen wählt die Stunde (senkrecht scrollt die Seite weiter). */
  zeichne(el, g) {
    if (!el) return;
    el.__g = g;
    if (el.__key !== g.key) { el.__key = g.key; el.innerHTML = g.svg; }
    if (el.__an) return; el.__an = true;
    const wahl = e => { const r = el.getBoundingClientRect(), gg = el.__g; if (!gg || !gg.n) return; const i = stundeBei(((e.clientX - r.left) * gg.breite) / r.width, gg.n); if (i !== this.state.wahl) this.setState({ wahl: i }); };
    el.addEventListener('pointerdown', e => { el.__zieh = true; wahl(e); });
    el.addEventListener('pointermove', e => { if (el.__zieh) wahl(e); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, () => { el.__zieh = false; }));
  }
  karte(el, w) {
    const d = this.props.daten, x = w.x;
    if (!el) return;
    if (!x.map) { el.innerHTML = `<p style="margin: 0; padding: 150px 24px 0; text-align: center; font-size: 14px; line-height: 1.4; color: #a39f93">Für ${esc(x.lake.name)} ist noch keine Karte auf dem Handy. Lies unter „Mehr“ deine Startdatei ein.</p>`; return; }
    const key = x.lake.id + w.dir + w.kmh;
    if (el.__key === key) return; el.__key = key;
    const map = x.map, v = w.v, X = px => f1((px - v.vx) * v.sc), Y = py => f1((py - v.vy) * v.sc);
    const pfad = (pts, zu) => 'M' + pts.map(p => X(p[0]) + ' ' + Y(p[1])).join('L') + (zu ? 'Z' : '');
    const o = [`<image href="${map.image}" x="${f1(-v.vx * v.sc)}" y="${f1(-v.vy * v.sc)}" width="${f1(map.w * v.sc)}" height="${f1(map.h * v.sc)}" preserveAspectRatio="none"></image>`,
      `<rect width="${W}" height="${v.H}" fill="#000000" fill-opacity="0.18"></rect>`];
    map.lines.forEach(l => {
      // Ufer und Inseln zeigt das Luftbild selbst – nur die Wind-Abschnitte werden farbig nachgezogen
      if (l.art === 'loch') o.push(`<path d="${pfad(l.pts, true)}" fill="#000000" fill-opacity="0.35" stroke="#ece8dc" stroke-opacity="0.8" stroke-width="1"></path>`);
    });
    const belegt = [];
    const frei = (bx, by, bw, bh) => { if (belegt.some(b => bx < b[0] + b[2] && bx + bw > b[0] && by < b[1] + b[3] && by + bh > b[1])) return false; belegt.push([bx, by, bw, bh]); return true; };
    x.spots.slice().sort((a, b) => (b.kind === 'bereich') - (a.kind === 'bereich')).forEach(s => {
      const bw = s.name.length * 6.3 + 6;
      if (!frei(X(s.x) - bw / 2, Y(s.y) - (s.kind === 'bereich' ? 44 : 12), bw, s.kind === 'bereich' ? 16 : 14)) return;
      if (s.kind === 'bereich' || w.zonen.includes(s.name))  { const rx = f1(Math.max(18, Math.min(46, 55 * v.sc))); o.push(`<ellipse cx="${X(s.x)}" cy="${Y(s.y)}" rx="${rx}" ry="${f1(rx * 0.6)}" fill="#00FF5E" fill-opacity="0.12" stroke="#00FF5E" stroke-opacity="0.7" stroke-width="1.3" stroke-dasharray="5 4"></ellipse><text x="${X(s.x)}" y="${f1(Y(s.y) - rx * 0.6 - 6)}" fill="#ece8dc" stroke="#000000" stroke-width="3" paint-order="stroke" font-family="Barlow, sans-serif" font-size="12" font-weight="700" text-anchor="middle">${esc(s.name)}</text>`); }
      else o.push(`<text x="${X(s.x)}" y="${Y(s.y)}" fill="#ece8dc" fill-opacity="0.85" stroke="#000000" stroke-width="3" paint-order="stroke" font-family="Barlow, sans-serif" font-size="11" font-style="italic" text-anchor="middle">${esc(s.name)}</text>`);
    });
    if (x.platz) o.push(`<circle cx="${X(x.platz.x)}" cy="${Y(x.platz.y)}" r="6" fill="#ece8dc" stroke="#000000" stroke-width="2"></circle><text x="${f1(X(x.platz.x) - 10)}" y="${f1(Y(x.platz.y) + 4)}" fill="#ece8dc" stroke="#000000" stroke-width="3" paint-order="stroke" font-family="Barlow, sans-serif" font-size="12" font-weight="600" text-anchor="end">${esc((x.platz.name || 'Angelplatz').split(' (')[0])}</text>`);
    w.seiten.lee.forEach(l => { const dd = pfad(l); o.push(`<path d="${dd}" fill="none" stroke="#000000" stroke-opacity="0.5" stroke-width="6" stroke-dasharray="0.1 7" stroke-linecap="round"></path><path d="${dd}" fill="none" stroke="#ece8dc" stroke-width="3.5" stroke-dasharray="0.1 7" stroke-linecap="round"></path>`); });
    w.seiten.auf.forEach(l => { const dd = pfad(l); o.push(`<path d="${dd}" fill="none" stroke="#000000" stroke-opacity="0.6" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"></path><path d="${dd}" fill="none" stroke="#00FF5E" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></path>`); });
    const hin = (WINKEL[w.dir] + 180) % 360;
    const pfeil = (dx, lang, k) => { const sw = k ? 6.2 : 5.4, sl = k ? 3.2 : 2.4, a = -lang, b = lang * 0.66;
      return `<path d="M${dx} ${f1(b)}V${a + 14}" stroke="#000000" stroke-opacity="0.55" stroke-width="${sw}" stroke-linecap="round"></path><path class="wehen" d="M${dx} ${f1(b)}V${a + 14}" stroke="#ece8dc" stroke-width="${sl}" stroke-linecap="round" stroke-dasharray="12 9"></path>`
        + `<path d="M${dx - 10} ${a + 12}L${dx} ${a}L${dx + 10} ${a + 12}" fill="none" stroke="#000000" stroke-opacity="0.55" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"></path><path d="M${dx - 10} ${a + 12}L${dx} ${a}L${dx + 10} ${a + 12}" fill="none" stroke="#ece8dc" stroke-width="${sl}" stroke-linecap="round" stroke-linejoin="round"></path>`; };
    o.push(`<g transform="translate(${w.mitte}) rotate(${hin})" opacity="${w.kmh != null && w.kmh < 8 ? 0.55 : 1}">${pfeil(-58, 42, false)}${pfeil(0, 62, true)}${pfeil(58, 42, false)}</g>`);
    o.push(`<g transform="translate(${v.H < 220 ? 32 : 44} ${v.H - (v.H < 220 ? 30 : 42)}) scale(${v.H < 220 ? 0.72 : 1})"><circle r="30" fill="#000000" fill-opacity="0.72" stroke="#ece8dc" stroke-opacity="0.6" stroke-width="1"></circle><text y="-17" fill="#ece8dc" font-family="Barlow Condensed, sans-serif" font-size="11" font-weight="700" text-anchor="middle">N</text><g transform="rotate(${hin})"><path d="M0 16V-12" stroke="#00FF5E" stroke-width="3" stroke-linecap="round"></path><path d="M-7 -5L0 -14L7 -5" fill="none" stroke="#00FF5E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path></g></g>`);
    const quelle = (map.source || '').split(' · ')[0];
    if (quelle) o.push(`<text x="10" y="18" fill="#ece8dc" fill-opacity="0.8" stroke="#000000" stroke-width="2.5" paint-order="stroke" font-family="Barlow, sans-serif" font-size="9.5">${esc(quelle)}</text>`);
    el.innerHTML = `<svg width="${W}" height="${v.H}" viewBox="0 0 ${W} ${v.H}" aria-hidden="true" style="display: block; position: absolute; left: 0; top: 0">${o.join('')}</svg>`;
  }
  renderVals() {
    const d = this.props.daten; if (!d) return {};
    const st = this.state || {}, jetzt = Date.now();
    const see = Math.min(st.see === undefined ? d.start : st.see, d.seen.length - 1), x = d.seen[see];
    const sieben = st.zeit === 7;
    const a = new Date(); a.setHours(0, 0, 0, 0);
    const von = a.getTime(), bis = von + (sieben ? 7 : 3) * DAY - HOUR;
    const quelle = (st.stunden && st.stunden[x.lake.id]) || [];
    const r = raster(quelle, von, bis);
    const ij = Math.max(0, r.findIndex(z => z.t > jetzt) - 1);
    const wahl = Math.min(r.length - 1, isNum(st.wahl) ? st.wahl : ij);
    const g = grafik(r, { jetzt, wahl, tendenzAb: von + 6 * DAY });
    const h = r[wahl] || {};
    const hatWerte = quelle.length > 0;
    const dir = richtung(h.windDeg), kmh = isNum(h.windKmh) ? Math.round(h.windKmh) : null;
    const seiten = x.map && dir ? uferSeiten(x.map, dir) : { auf: [], lee: [] };
    const aufName = x.map && dir ? seitenName(x.map, seiten.auf) : null, leeName = x.map && dir ? seitenName(x.map, seiten.lee) : null;
    const nahAuf = x.map && dir ? x.spots.filter(s => abstand(seiten.auf, s.x, s.y) < 80).slice(0, 2) : [];
    const nahLee = x.map && dir ? x.spots.filter(s => abstand(seiten.lee, s.x, s.y) < 80 && !nahAuf.includes(s)).slice(0, 2) : [];
    const v = x.map ? ansicht(x.map, x.spots, x.platz) : null;
    const kH = v ? v.H : 230;
    const w = { x, dir: dir || 'SW', kmh, seiten, v, zonen: x.zonen, mitte: '170 ' + Math.round(kH / 2) };
    const n = d.seen.length;
    const quelleText = !hatWerte ? (st.geladen ? 'keine Vorhersage' : 'wird geladen …') : h.t > von + 6 * DAY ? 'nur Tendenz' : h.t <= jetzt ? 'gemessen' : 'Vorhersage';
    return {
      zurueckLink: zurueckZu('WindSee', '#/Main'),
      seeSpalten: Math.min(n, 3),
      seen: d.seen.map((y, i) => ({ text: y.lake.short, p: i === see, s: i === see ? chipAn : chipAus, k: () => this.setState({ see: i, wahl: undefined }) })),
      zeiten: [3, 7].map(z => ({ text: z + ' Tage', p: (z === 7) === sieben, s: zeitStil((z === 7) === sieben), k: () => this.setState({ zeit: z, wahl: undefined }) })),
      stunde: r[wahl] ? stundeText(r[wahl].t, jetzt) : '',
      quelle: quelleText,
      frontText: hatWerte ? frontText(r, g.front, jetzt) : 'Ohne Netz und ohne gespeicherte Werte gibt es hier noch nichts zu zeigen.',
      grafikRef: el => this.zeichne(el, { key: x.lake.id + ':' + (sieben ? 7 : 3) + ':' + wahl + ':' + quelle.length, svg: hatWerte ? g.svg : '', n: g.n || 0, breite: GW }),
      grafikAria: hatWerte ? 'Wetter ' + x.lake.name + ', ' + (r[wahl] ? stundeText(r[wahl].t, jetzt) : '') + ': Temperatur ' + g.werte.temp + ', Luftdruck ' + g.werte.druck + ', Regen ' + g.werte.regen + ', Wind ' + g.werte.wind + ', Wolken ' + g.werte.wolken : 'Noch keine Wetterwerte',
      windKurz: dir ? 'aus ' + dir + (kmh != null ? ' · ' + kmh + ' km/h' : '') : '–',
      karteRef: el => this.karte(el, w),
      karteStil: 'position: relative; width: 340px; height: ' + kH + 'px; overflow: hidden; background: #0c0c0c',
      karteInnen: 'position: absolute; left: 0; top: 0; width: 340px; height: ' + kH + 'px',
      karteAria: 'Luftbild ' + x.lake.name + ' mit Windrichtung und auflandigem Ufer in Grün',
      auf: !x.map ? 'Ohne Karte nicht berechenbar' : !dir ? '–' : (aufName || 'kein Ufer genau im Wind') + (nahAuf.length ? ' – ' + nahAuf.map(s => s.name).join(', ') : ''),
      lee: !x.map || !dir ? '–' : (leeName || '–') + (nahLee.length ? ' – ' + nahLee.map(s => s.name).join(', ') : '')
    };
  }
}

dcSeite(V, WindSee, async param => {
  const lauf = await laufenderAnsitz();
  const seen = [];
  for (const lake of await alleSeen()) {
    const map = await mapOf(lake.id), spots = map ? (await spotsOf(lake.id)).filter(s => s.x != null && s.kind !== 'bereich') : [];   // Bereiche zeigt keine Karte mehr (28.11.)
    seen.push({ lake, map, spots, platz: map && map.platz, zonen: [] });
  }
  if (!seen.length) return null;
  const want = param || (lauf && lauf.lakeId);
  const start = Math.max(0, seen.findIndex(x => x.lake.id === want));
  return { seen, start, laeuft: !!lauf };
}, { auch: ['windsee'] });
