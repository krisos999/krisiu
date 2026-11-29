// 4b · Spot markieren – 1:1 wie Entwurf Spot. Die Karte (Luftbild, Ufer, Tiefenlinien, Spots) kommt aus der privaten Startdatei.
import V from '../vorlagen/Spot.js';
import mache from '../vorlagen/Spot.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions, mapOf, spotsOf } from '../core/repo.js';
import { wurfweite } from '../core/karte.js';
import { platzEintragen, platzGrundText } from '../core/platz.js';
import { sv, grundkarte, tiefenWerte, hotWerte, ganzerSee, seeRahmen } from '../ui/karte.js';
import { go, sicher } from '../ui/app.js';
import { laufenderAnsitz, rutenVon } from '../ui/daten.js';
import { rutenEntwurfVon } from './fangfluss.js';
import { tiefenPunkte, deeperSchluessel } from './DeeperImport.js';
import { settings } from '../core/repo.js';

const B = 342, H = 400, BONE = '#ece8dc';

/** Ausschnitt: alle Spots, Platz und Köder-Spot passen hinein (höchstens 4 px je Meter). */
/** Ausschnitt der Karte: immer der ganze See, dazu alle Punkte (Spots, Angelplatz, Köder). */
export function ausschnitt(map, punkte) { return ganzerSee(map, punkte, B, H); }

const Basis = mache(DCLogic);
class Spot extends Basis {
  componentDidMount() {
    const d = this.props.daten;
    if (!d) return go('Ansitz');
    if (!d.map) return location.replace('#/KeineKarte/' + String(d.nr));
    const st = {};
    const pl = d.s.platz || d.map.platz;
    if (pl) Object.assign(st, this.inPx(pl, 'p'));
    const e = d.e, r = d.r;
    const k = e.kx != null ? { x: e.kx, y: e.ky } : r && r.kx != null ? { x: r.kx, y: r.ky } : null;
    if (k) Object.assign(st, this.inPx(k, 'k'));
    st.spotName = e.spot || (r && r.spot) || '';
    st.platzName = (d.s.platz && d.s.platz.name) || (d.map.platz && d.map.platz.name) || '';
    if (!pl) st.modus = 'platz';
    this.setState(st);
    // Noch kein Angelplatz: Standort fragen und von selbst eintragen. Klappt es nicht, tippt der Angler selbst.
    if (!d.s.platz && d.map.geo) this.standortNehmen(true);
  }
  /** Angelplatz aus dem Standort. still = ohne Meldung, wenn es nicht klappt, und nie über einen von Hand gesetzten Punkt. */
  async standortNehmen(still) {
    const d = this.props.daten;
    if (!still) this.zeige('Standort wird gesucht …');
    const r = await platzEintragen(d.s.id, { ueberschreiben: !still, timeoutMs: still ? 8000 : 15000, maxAlterMs: still ? 60000 : 0, abbrechen: () => still && this._getippt }).catch(e => ({ grund: 'standort', text: e.message }));
    if (!r.platz) { if (!still && r.grund !== 'ende') this.zeige(platzGrundText(r, d.lake) + ' Tippe auf deinen Platz am Ufer.'); return; }
    const st = this.state || {};
    const K = st.kx !== undefined ? this.inM(st.kx, st.ky) : null; // Köder-Punkt in Metern merken – der Ausschnitt ändert sich gleich
    const frisch = await this.props.neuLaden().catch(() => null);
    if (frisch && frisch.map) Object.assign(d, frisch); else d.s = r.session;
    // Der Ausschnitt soll den neuen Platz zeigen – und den Köder-Punkt, falls schon einer getippt ist.
    d.view = ausschnitt(d.map, d.spots.map(x => ({ x: x.x, y: x.y })).concat([r.platz], K ? [K] : []));
    this._neu = true;
    this.setState(Object.assign({}, this.inPx(r.platz, 'p'), K ? this.inPx(K, 'k') : {}, { modus: 'spot', platz: true }));
    this.zeige('Angelplatz aus deinem Standort eingetragen');
  }
  get v() { return this.props.daten.view; }
  inPx(m, a) { return { [a + 'x']: (m.x - this.v.x0) * this.v.sc, [a + 'y']: (m.y - this.v.y0) * this.v.sc }; }
  inM(x, y) { return { x: this.v.x0 + x / this.v.sc, y: this.v.y0 + y / this.v.sc }; }
  karteZeichnen(el) {
    if (!el) return;
    const d = this.props.daten, ansicht = (this.state || {}).ansicht || 'luft', luft = ansicht !== 'kontur';
    if (el.__ansicht === ansicht && !this._neu) return;
    el.__ansicht = ansicht; this._neu = false;
    const { sc, x0, y0 } = this.v;
    const svg = sv('svg', { width: B, height: H, viewBox: `${x0} ${y0} ${B / sc} ${H / sc}`, style: 'position:absolute;left:0;top:0;display:block', role: 'img', 'aria-label': 'Karte ' + d.lake.name },
      ...grundkarte(d.map, sc, { luft, tiefe: ansicht === 'tiefe', hot: ansicht === 'hot', spots: d.spots, breite: B, x0 }), ...(d.deeper ? tiefenPunkte(d.deeper.punkte, sc, 1.3) : []));
    // Maßstab, Quelle, Übersicht – in Bildschirm-Pixeln
    const L = [5, 10, 20, 25, 50, 100, 200, 250, 500].find(m => m * sc >= 34) || 500, px = L * sc;
    const ov = sv('svg', { width: B, height: H, style: 'position:absolute;left:0;top:0;display:block;pointer-events:none' },
      sv('path', { d: `M${330 - px} 384h${px}`, stroke: BONE, 'stroke-width': 2 }),
      sv('path', { d: `M${330 - px} 380v8M330 380v8`, stroke: BONE, 'stroke-width': 2 }),
      sv('text', { x: 330 - px / 2, y: 377, fill: BONE, stroke: '#000', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'Barlow, sans-serif', 'font-size': 11, 'font-weight': 600, 'text-anchor': 'middle' }, L + ' m'),
      sv('text', { x: 10, y: H - 7, fill: BONE, 'fill-opacity': 0.8, stroke: '#000', 'stroke-width': 2.5, 'paint-order': 'stroke', 'font-family': 'Barlow, sans-serif', 'font-size': 9.5 }, (d.map.source || '').split(' · ')[0] || 'Karte'));
    // Übersicht unten links: ganzer See mit dem Ausschnitt
    const ow = 108, oh = Math.min(58, ow * d.map.h / d.map.w), os = Math.min(ow / d.map.w, oh / d.map.h);
    const R = seeRahmen(d.map), ganz = R.x >= x0 - 1 && R.y >= y0 - 1 && R.x + R.w <= x0 + B / sc + 1 && R.y + R.h <= y0 + H / sc + 1;
    if (!ganz) {                                   // nur wenn der See nicht ganz zu sehen ist
      const g = sv('g', {});
      g.append(sv('rect', { x: 8, y: H - 8 - oh, width: ow, height: oh, rx: 8, fill: '#000', 'fill-opacity': 0.72, stroke: '#444444' }));
      d.map.lines.filter(l => l.art === 'ufer').forEach(l => g.append(sv('path', { d: 'M' + l.pts.map(p => (8 + p[0] * os).toFixed(1) + ' ' + (H - 8 - oh + p[1] * os).toFixed(1)).join('L'), fill: 'none', stroke: BONE, 'stroke-width': 1 })));
      g.append(sv('rect', { x: 8 + x0 * os, y: H - 8 - oh + y0 * os, width: B / sc * os, height: H / sc * os, fill: 'none', stroke: '#00FF5E', 'stroke-width': 1.5 }));
      ov.append(g);
    }
    el.replaceChildren(svg, ov);
  }
  renderVals() {
    const d = this.props.daten; if (!d || !d.map) return {};
    const st = this.state || {};
    const v = super.renderVals();
    const P = st.px !== undefined ? this.inM(st.px, st.py) : null, K = st.kx !== undefined ? this.inM(st.kx, st.ky) : null;
    const w = P && K ? wurfweite(P, K) : null;
    const basisTippen = v.tippen;
    // Ohne gesetzten Punkt keine Beispiel-Lage aus dem Entwurf zeigen
    if (st.kx === undefined) Object.assign(v, { pin: 'display: none', linie: 'display: none' });
    if (st.px === undefined) Object.assign(v, { platzAnker: 'display: none', punkt: 'display: none', schild: 'display: none', linie: 'display: none', ring: 'display: none' });
    return Object.assign(v, tiefenWerte(d.map), hotWerte(d.map), {
      kopf: 'Rute ' + d.nr + ' · Spot', pinNr: d.nr,
      zurueckLink: d.zweck === 'fang' ? '#/Rute/' + d.nr + '~fang' : '#/RuteEinrichten/' + d.nr + (d.zweck === 'fehlbiss' ? '~fehlbiss' : ''),
      karteRef: el => this.karteZeichnen(el),
      entfernung: w ? w + ' m' : (d.e.entfernungM || (d.r && d.r.entfernungM)) ? (d.e.entfernungM || d.r.entfernungM) + ' m' : '–',
      schildText: 'Angelplatz',
      spotName: st.spotName || '', platzName: st.platzName || '',
      spotNameAendern: ev => { this.state.spotName = ev.target.value; this.state.spotAuto = false; },
      platzNameAendern: ev => { this.state.platzName = ev.target.value; },
      tippen: ev => {
        basisTippen(ev);
        if ((this.state || {}).modus === 'platz') { this._getippt = true; return; }
        // Bekannte Spots rasten ein (12 Bildschirm-Pixel, auch gezoomt)
        const s2 = this.state, m = this.inM(s2.kx, s2.ky), f = ev.massstab || (ev.currentTarget && ev.currentTarget.getBoundingClientRect().width / 342) || 1;   // massstab: Tipp aus dem Vollbild
        const nah = d.spots.filter(x => x.kind !== 'bereich').map(x => ({ x, dpx: Math.hypot((x.x - m.x) * this.v.sc, (x.y - m.y) * this.v.sc) })).sort((a, b) => a.dpx - b.dpx)[0];
        if (nah && nah.dpx * f <= 12) this.setState(Object.assign(this.inPx(nah.x, 'k'), { spotName: nah.x.name, spotAuto: true }));
        else if (s2.spotAuto) this.setState({ spotName: '', spotAuto: false });
      },
      meinStandort: ev => { ev.stopPropagation(); this.standortNehmen(false); },
      speicherePlatz: async () => {
        const s2 = this.state || {}; if (s2.px === undefined) return;
        const m = this.inM(s2.px, s2.py);
        // Nur den Platz ändern (nicht den ganzen Ansitz zurückschreiben), auf 10 cm gerundet
        const neu = await sicher(() => sessions.save({ id: d.s.id, platz: { x: Math.round(m.x * 10) / 10, y: Math.round(m.y * 10) / 10, name: (s2.platzName || '').trim() || null } }));
        if (neu) { d.s = neu; this.setState({ modus: 'spot', platz: true }); this.zeige && this.zeige('Angelplatz gespeichert'); }
      },
      uebernehmen: ev => {
        const s2 = this.state || {};
        if (s2.kx === undefined) { ev.preventDefault(); this.zeige && this.zeige('Tipp erst auf die Karte, wo dein Köder liegt'); return; }
        const m = this.inM(s2.kx, s2.ky);
        Object.assign(d.e, { spot: (s2.spotName || '').trim() || 'Spot auf der Karte', entfernungM: w, kx: Math.round(m.x * 10) / 10, ky: Math.round(m.y * 10) / 10 });
      }
    });
  }
}

dcSeite(V, Spot, async p => {
  const s = await laufenderAnsitz(); if (!s) return null;
  const [n, zweck] = String(p || '1').split('~'); const nr = Number(n) || 1;
  const lake = await lakes.get(s.lakeId), map = await mapOf(s.lakeId);
  const spots = map ? (await spotsOf(lake.id)).filter(x => x.x != null) : [];
  const r = rutenVon(s).find(x => x.nr === nr) || null, e = rutenEntwurfVon(s, nr);
  if (!map) return { s, nr, map: null };
  const pkt = spots.map(x => ({ x: x.x, y: x.y })).concat(s.platz || map.platz ? [s.platz || map.platz] : [], e.kx != null ? [{ x: e.kx, y: e.ky }] : r && r.kx != null ? [{ x: r.kx, y: r.ky }] : []);
  return { s, lake, map, spots, nr, zweck: zweck || 'einrichten', r, e, view: ausschnitt(map, pkt), deeper: await settings.get(deeperSchluessel(lake.id), null) };
}, { auch: ['SpotVSA'] });
