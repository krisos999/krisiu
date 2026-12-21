// 1c3 · Krisius Ruten-Tipp: Wo würde Krisiu die Ruten legen – und warum? 1:1 wie Entwurf.
// Zwei Wege hierher: aus der Planung (#/RutenTipp/<See>~<von>~<bis>) und aus dem laufenden Ansitz (#/RutenTipp).
// Der Tipp selbst wird in ui/rutentipp.js gerechnet – nur aus dem, was auf dem Handy liegt.
import V from '../vorlagen/RutenTipp.js';
import mache from '../vorlagen/RutenTipp.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { isNum } from '../core/util.js';
import { entries, mapOf, spotsOf, lakes } from '../core/repo.js';
import { sag } from '../core/krisiu-texte.js';
import { go } from '../ui/app.js';
import { alleSeen, laufenderAnsitz, rutenVon, wetterJetzt } from '../ui/daten.js';
import { bisseAus } from '../ui/analyse.js';
import { bewerte } from '../ui/planen.js';
import { sv, grundkarte, tiefenWerte, hotWerte } from '../ui/karte.js';
import { rutenTipp, lageVon, LAGE_WORT } from '../ui/rutentipp.js';
import { R8, RICHTUNG_NAME } from './ufer.js';
import { ausschnitt } from './Spot.js';
import { rutenEntwurfVon } from './fangfluss.js';

const B = 342, H = 400, BONE = '#ece8dc', GRUEN = '#00FF5E';
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const tagAus = iso => { const [j, m, t] = iso.split('-').map(Number); return new Date(j, m - 1, t); };
const kurz = d => d.getDate() + '.' + (d.getMonth() + 1) + '.';
const komma = v => String(v).replace('.', ',').replace('-', '−');
const f1 = v => Math.round(v * 10) / 10;
export const VORSCHLAG = 'plan-vorschlag';      // Übergabe an „Ruten planen“ (bis dort gespeichert wird)

class RutenTipp extends mache(DCLogic) {
  tipp() { return this.props.daten.T; }
  /** Echte Karte des Sees mit Windufer und den Linien vom Angelplatz zu Krisius Stellen. */
  karteZeichnen(el, ruten) {
    const d = this.props.daten;
    if (!el) return;
    if (d.ohneKarte) { el.replaceChildren(); return; }
    const ansicht = (this.state || {}).ansicht || 'luft', tiefe = ansicht === 'tiefe', hot = ansicht === 'hot', key = ruten.map(r => r.nr).join(',') + '|' + ansicht;
    if (el.__key === key) return; el.__key = key;
    const { sc, x0, y0 } = d.view, X = x => f1((x - x0) * sc), Y = y => f1((y - y0) * sc);
    const svg = sv('svg', { width: B, height: H, viewBox: `${x0} ${y0} ${B / sc} ${H / sc}`, style: 'position:absolute;left:0;top:0;display:block', role: 'img', 'aria-label': 'Karte ' + d.lake.name + ' mit Krisius Stellen' },
      ...grundkarte(d.map, sc, { luft: true, tiefe, hot, spots: d.spots, breite: B, x0 }));
    const pfad = l => 'M' + l.map(p => X(p[0]) + ' ' + Y(p[1])).join('L');
    const ov = sv('svg', { width: B, height: H, style: 'position:absolute;left:0;top:0;display:block;pointer-events:none' },
      sv('text', { x: 10, y: H - 7, fill: BONE, 'fill-opacity': 0.8, stroke: '#000', 'stroke-width': 2.5, 'paint-order': 'stroke', 'font-family': 'Barlow, sans-serif', 'font-size': 9.5 }, (d.map.source || '').split(' · ')[0] || 'Karte'),
      ...(d.auf.length ? [sv('path', { d: d.auf.map(pfad).join(''), fill: 'none', stroke: GRUEN, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-opacity': 0.9 })] : []),
      ...(d.platz && ruten.length ? [sv('path', { d: ruten.map(r => `M${X(d.platz.x)} ${Y(d.platz.y)}L${f1(r.x)} ${f1(r.y)}`).join(''), fill: 'none', stroke: BONE, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' })] : []));
    el.replaceChildren(svg, ov);
  }
  extra(st, T, ruten) { const d = this.props.daten; return Object.assign(d.ohneKarte ? { hatTiefe: false, hatHot: false } : Object.assign(tiefenWerte(d.map), hotWerte(d.map)), { karteRef: el => this.karteZeichnen(el, ruten) }); }
  /** Planung: Krisius Stellen an „Ruten planen“ übergeben – gespeichert wird erst dort. */
  uebernehmen(e, ruten) {
    const d = this.props.daten;
    if (d.s) return;                                   // im Ansitz ist der Knopf nur der Weg zu „Ruten und Plätze“
    try { sessionStorage.setItem(VORSCHLAG, JSON.stringify({ lakeId: d.lake.id, von: d.von, bis: d.bis, rods: ruten.map(r => ({ kx: r.kx, ky: r.ky, spot: r.name, entfernungM: r.m || null })) })); } catch (err) { /* dann eben von Hand */ }
  }
  /** Ansitz: Die Stelle als Spot der Rute vormerken und die Rute zum Einrichten öffnen (Köder und Fotos kommen dort). */
  einrichten(e, r, i) {
    if (e && e.preventDefault) e.preventDefault();
    const d = this.props.daten; if (!d.s) return;
    Object.assign(rutenEntwurfVon(d.s, i + 1), { spot: r.name, entfernungM: r.m || null, kx: r.kx, ky: r.ky });
    go('RuteEinrichten', String(i + 1));
  }
}

dcSeite(V, RutenTipp, async param => {
  const teile = String(param || '').split('~');
  const s = teile[0] ? null : await laufenderAnsitz();
  let lake, von = null, bis = null;
  if (s) lake = await lakes.get(s.lakeId);
  else {
    lake = (await alleSeen()).find(l => l.id === teile[0]); von = teile[1]; bis = teile[2] || teile[1];
    if (!lake || !/^\d{4}-\d{2}-\d{2}$/.test(von || '') || !/^\d{4}-\d{2}-\d{2}$/.test(bis || '')) return null;
  }
  if (!lake) return null;
  const map = await mapOf(lake.id);
  const zurueck = s ? '#/Ruten' : '#/Planen';   // „Ruten planen“ gibt es seit 0.42.0 nicht mehr
  if (!map) return { ohneKarte: true, lake, s, von, bis, map: { w: 1, h: 1, lines: [] }, spots: [], auf: [], platz: null, view: { sc: 1, x0: 0, y0: 0 },
    T: { kurz: lake.short, wann: s ? 'Heute · Ansitz läuft' : 'Planung', pille: 'Krisiu', zurueckLink: zurueck, satz: sag('tipp.ohne'), lageText: '', mitWind: false, platz: null, n: 2, ruten: [], ohneStellen: true,
      leerText: 'Für ' + lake.name + ' ist noch keine Karte auf dem Handy. Ohne Karte kann ich dir keine Stelle zeigen.', leerLink: '#/Mehr', regelText: '', beruht: '', knopf: '', weiterLink: zurueck, selbstText: 'Zurück', selbstLink: zurueck, linkText: '' } };

  const spots = (await spotsOf(lake.id)).filter(x => x.x != null && x.kind !== 'bereich');   // Bereiche zählen nicht mehr (28.11.)
  const platz = (s && s.platz) || map.platz || null;
  const bisse = bisseAus((await entries.list()).filter(e => e.lakeId === lake.id))
    .map(e => ({ x: e.spotXY && isNum(e.spotXY.x) ? e.spotXY.x : null, y: e.spotXY && isNum(e.spotXY.y) ? e.spotXY.y : null, fang: e.type === 'fang', wd: (e.weather && e.weather.windDir) || null }))
    .filter(b => b.x != null);

  // Wetter: der geplante Tag bzw. heute; im Ansitz zählt für den Wind, was jetzt gemessen ist
  const tag = s ? new Date(new Date().setHours(0, 0, 0, 0)) : tagAus(von);
  let t = null, b = null, quelle = null, wind = null, windKmh = null, windJetzt = false;
  if (isNum(lake.lat)) {
    const r = await bewerte(lake, [tag]).catch(() => null);
    if (r && r.tage[0] && r.tage[0].b) { t = r.tage[0].t; b = r.tage[0].b; quelle = r.quelle || 'Wetterdienst'; wind = t.wind || null; windKmh = t.windKmh; }
    if (s) { const w = await wetterJetzt(lake).catch(() => null); if (w && w.wx && w.wx.windDir) { wind = w.wx.windDir; windKmh = w.wx.windKmh; windJetzt = true; } }
  }
  const lage = lageVon(t, b);
  const nRuten = s ? Math.max(1, Math.min(4, rutenVon(s).length)) : 2;
  const erg = rutenTipp({ map, spots, kanten: map.kanten || null, hot: map.hotspots || null, tipps: lake.tipps || null, platz, lage, wind, windKmh, bisse, n: 4 });

  // Ausschnitt: alle Stellen des Tipps, der Angelplatz – ohne Stellen der ganze See
  const view = ausschnitt(map, erg.ruten.map(r => ({ x: r.x, y: r.y })).concat(platz ? [platz] : []));
  const px = p => ({ x: f1((p.x - view.x0) * view.sc), y: f1((p.y - view.y0) * view.sc) });
  const drin = p => p.x >= 0 && p.y >= 0 && p.x <= B && p.y <= H;

  // Sätze
  const nacht = t && isNum(t.nachtMin) ? (t.nachtMin < 0 ? 'Frostnacht' : t.nachtMin < 2 ? 'Kalte Nacht' : t.nachtMin < 4 ? 'Kühle Nacht' : 'Milde Nacht') + ' (' + komma(Math.round(t.nachtMin)) + ' °C)' : null;
  const windSatz = wind ? (isNum(windKmh) && windKmh < 6 ? 'kaum Wind' : 'Wind ' + (windJetzt ? 'jetzt ' : '') + 'aus ' + RICHTUNG_NAME[wind] + (isNum(windKmh) ? ' mit ' + Math.round(windKmh) + ' km/h' : '')) : null;
  const druck = b && b.druckAenderung != null ? (b.druckAenderung <= -1.5 ? 'Druck fällt' : b.druckAenderung >= 1.5 ? 'Druck steigt' : 'Druck stabil') : null;
  // Die Wind-Regel zählt nur, wenn überhaupt Wind geht
  const windRegel = !erg.mitWind ? '' : lake.tipps && lake.tipps.wind && lake.tipps.wind[wind] ? lake.tipps.wind[wind] : (erg.windUfer ? `Der Wind drückt aufs ${erg.windUfer}.` : '');
  const wetterText = [nacht, windSatz, druck].filter(Boolean).join(', ');
  const lageText = wetterText ? wetterText + '. ' + windRegel : 'Für diesen Tag habe ich kein Wetter – der Tipp beruht nur auf deinen Regeln und Spots.';
  const wtag = WT[tag.getDay()] + ' ' + kurz(tag);
  const kp = (map.kanten && map.kanten.punkte) || [], nK = kp.length;
  const nH = ((map.hotspots && map.hotspots.punkte) || []).filter(p => !kp.some(k => Math.hypot(k.x - p.x, k.y - p.y) <= 20)).length;   // ACW: Hot Spots sind die Kanten – nicht doppelt zählen
  const beruht = erg.ohneStellen ? (wetterText ? 'Beruht auf: Wetter für ' + (s ? 'heute' : wtag) + ' (' + quelle + ') und der Uferform aus dem Luftbild.' : '')
    : 'Beruht auf: ' + [t ? 'Wetter für ' + (s ? 'heute' : wtag) + ' (' + quelle + ')' + (windJetzt ? ', Wind jetzt gemessen' : '') : null,
      lake.tipps ? 'deinen Regeln für ' + lake.short : null,
      'deinen ' + [spots.length ? spots.length + (spots.length === 1 ? ' Spot' : ' Spots') : null, nK ? nK + (nK === 1 ? ' Kante' : ' Kanten') : null,
        nH ? nH + ' Hot Spots' : null].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' und $1'),
      bisse.length ? bisse.length + (bisse.length === 1 ? ' Biss' : ' Bissen') + ' mit Spot' : null].filter(Boolean).join(', ') + '.'
      + (bisse.length ? '' : ' Noch keine Bisse mit Spot im Logbuch.') + ' Faustregeln sind als solche benannt. Keine Garantie – Fische lesen keine Karten.'
      + (!s && von !== bis ? ' Bei mehreren Tagen gilt der Tipp für den ersten Tag.' : '');
  const anlass = lake.id + '|' + (s ? s.id : von) + '|' + new Date().toDateString();

  const T = {
    kurz: lake.short, wann: s ? 'Heute · Ansitz läuft' : (von === bis ? wtag : kurz(tagAus(von)).replace(/\.$/, '') + '–' + kurz(tagAus(bis))) + ' · Planung',
    pille: 'Krisiu', zurueckLink: zurueck,
    satz: erg.ohneStellen ? sag('tipp.ohne', {}, anlass) : sag('tipp.auftakt', {}, anlass), lageText,
    wind: wind || '', windGrad: wind ? R8.indexOf(wind) * 45 : 0, mitWind: !!wind && erg.mitWind,
    platz: platz && drin(px(platz)) ? px(platz) : null, n: Math.min(nRuten, Math.max(1, erg.ruten.length)),
    ruten: erg.ruten.map(r => Object.assign(px(r), { nr: r.nr, kx: r.x, ky: r.y, m: r.m, name: r.name,
      rechts: [r.tiefeText, isNum(r.m) ? r.m + ' m' + (r.weit ? ' · Boot' : '') : null].filter(Boolean).join('\n'), gruende: r.gruende, warn: r.warn || '' })),
    ohneStellen: erg.ohneStellen,
    leerText: (windRegel || (wind ? '' : 'Auch den Wind kenne ich für diesen Tag nicht.')) + ' Lies deine Startdatei ein oder leg Spots an – dann zeig ich dir Stellen und sag, warum.',
    leerLink: '#/Mehr',
    regelKopf: 'Deine Regel für ' + (lage === 'normal' ? 'solche' : LAGE_WORT[lage].split(' ')[0] + 'e') + ' Tage',
    regelText: erg.ohneStellen ? '' : (erg.regel || '') + (erg.gemieden && erg.gemieden.length ? ' Heute lasse ich weg: ' + erg.gemieden.join(', ') + '.' : ''),
    beruht,
    knopf: s ? 'Zu Ruten und Plätze' : 'So übernehmen', weiterLink: zurueck, selbstText: s ? 'Zurück' : 'Selbst setzen', selbstLink: zurueck,
    linkText: s ? 'dort einrichten' : ''
  };
  return { lake, map, spots, s, von, bis, platz, view, auf: erg.auf, T };
}, { auch: ['rutentipp'] });
