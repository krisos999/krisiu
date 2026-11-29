// 1c2 · Ruten planen: Ruten vorab auf die Karte setzen – zu einem Tag oder Zeitraum. 1:1 wie Entwurf.
import V from '../vorlagen/PlanRuten.js';
import mache from '../vorlagen/PlanRuten.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { mapOf, spotsOf } from '../core/repo.js';
import { wurfweite } from '../core/karte.js';
import { planFuer, planGenau, planSpeichern, planLoeschen } from '../core/plaene.js';
import { toast, sicher } from '../ui/app.js';
import { halten } from '../ui/halten.js';
import { alleSeen } from '../ui/daten.js';
import { sv, grundkarte, tiefenWerte, hotWerte } from '../ui/karte.js';
import { ausschnitt } from './Spot.js';
import { KOEDER } from './Rute.js';

const B = 342, H = 400, BONE = '#ece8dc';
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const tag = iso => { const [j, m, t] = iso.split('-').map(Number); return new Date(j, m - 1, t); };
const kurz = iso => { const d = tag(iso); return d.getDate() + '.' + (d.getMonth() + 1) + '.'; };

class PlanRuten extends mache(DCLogic) {
  /** Krisius Vorschlag aus dem Ruten-Tipp (einmal lesen; gespeichert wird erst mit „Plan speichern“). */
  vorschlag() {
    if (this._vor === undefined) {
      const d = this.props.daten; this._vor = null;
      try { const v = JSON.parse(sessionStorage.getItem('plan-vorschlag') || 'null'); sessionStorage.removeItem('plan-vorschlag');
        if (v && v.lakeId === d.lake.id && v.von === d.von && v.bis === d.bis && Array.isArray(v.rods) && v.rods.length) this._vor = v.rods; } catch (e) { /* ohne Vorschlag */ }
    }
    return this._vor;
  }
  get v() { const d = this.props.daten; return this._v || (this._v = ausschnitt(d.map, d.spots.concat(d.platz ? [d.platz] : [], (this.vorschlag() || []).map(r => ({ x: r.kx, y: r.ky }))))); }
  koederNamen() { return KOEDER; }
  start() {
    const d = this.props.daten, { sc, x0, y0 } = this.v;
    const vor = this.vorschlag(), alt = (d.plan && d.plan.rods) || [];
    const ruten = vor ? vor.map((r, i) => ({ x: (r.kx - x0) * sc, y: (r.ky - y0) * sc, kx: r.kx, ky: r.ky, name: r.spot || '', m: r.entfernungM || null,
      koeder: ((alt[i] && alt[i].koeder) || []).map(k => KOEDER.indexOf(k)).filter(k => k >= 0) }))
      : d.plan && d.plan.rods.length ? d.plan.rods.map(r => ({ x: r.kx != null ? (r.kx - x0) * sc : undefined, y: r.kx != null ? (r.ky - y0) * sc : undefined, kx: r.kx, ky: r.ky, name: r.spot === 'Eigene Stelle' ? '' : r.spot || '', m: r.entfernungM || null,
      koeder: (r.koeder || []).map(k => KOEDER.indexOf(k)).filter(i => i >= 0) })) : [{ koeder: [] }, { koeder: [] }];
    return { kurz: d.lake.short, wann: (d.von === d.bis ? WT[tag(d.von).getDay()] + ' ' + kurz(d.von) : kurz(d.von).replace(/\.$/, '') + '–' + kurz(d.bis)), zurueckLink: d.zurueck, hatPlan: !!d.genau, tippLink: '#/RutenTipp/' + d.lake.id + '~' + d.von + '~' + d.bis, ruten };
  }
  /** Tipp in Bildpunkten → Lage auf der Karte; ganz nah an einem bekannten Spot rastet er ein (12 Bildschirm-Pixel, f = Zoom). */
  ort(x, y, f = 1) {
    const d = this.props.daten, { sc, x0, y0 } = this.v;
    let P = { x: x0 + x / sc, y: y0 + y / sc }, name = '';
    const nah = d.spots.filter(s => s.kind !== 'bereich').map(s => ({ s, px: Math.hypot((s.x - P.x) * sc, (s.y - P.y) * sc) })).sort((a, b) => a.px - b.px)[0];
    if (nah && nah.px * f <= 12) { P = { x: nah.s.x, y: nah.s.y }; name = nah.s.name; }
    return { x: (P.x - x0) * sc, y: (P.y - y0) * sc, kx: P.x, ky: P.y, name, m: d.platz ? wurfweite(d.platz, P) : null };
  }
  karteZeichnen(el) {
    const ansicht = (this.state || {}).ansicht || 'luft', tiefe = ansicht === 'tiefe', hot = ansicht === 'hot';
    if (!el || el.__ansicht === ansicht) return; el.__ansicht = ansicht;
    const d = this.props.daten, { sc, x0, y0 } = this.v;
    const svg = sv('svg', { width: B, height: H, viewBox: `${x0} ${y0} ${B / sc} ${H / sc}`, style: 'position:absolute;left:0;top:0;display:block', role: 'img', 'aria-label': 'Karte ' + d.lake.name },
      ...grundkarte(d.map, sc, { luft: true, tiefe, hot, spots: d.spots, breite: B, x0 }));
    const ov = sv('svg', { width: B, height: H, style: 'position:absolute;left:0;top:0;display:block;pointer-events:none' },
      sv('text', { x: 10, y: H - 7, fill: BONE, 'fill-opacity': 0.8, stroke: '#000', 'stroke-width': 2.5, 'paint-order': 'stroke', 'font-family': 'Barlow, sans-serif', 'font-size': 9.5 }, (d.map.source || '').split(' · ')[0] || 'Karte'));
    el.replaceChildren(svg, ov);
  }
  extra(st, ruten) {
    const d = this.props.daten;
    return Object.assign(tiefenWerte(d.map), hotWerte(d.map), {
      karteRef: el => this.karteZeichnen(el),
      speichern: async ev => {
        if (ev) ev.preventDefault();
        const rods = ruten.map((q, i) => ({ nr: i + 1, kx: q.kx != null ? q.kx : undefined, ky: q.kx != null ? q.ky : undefined, spot: q.name || (q.kx != null ? 'Eigene Stelle' : undefined), entfernungM: q.m || undefined, koeder: (q.koeder || []).map(k => KOEDER[k]).filter(Boolean) }));
        if (!rods.some(r => r.kx != null || r.koeder.length)) return this.zeige('Noch nichts geplant – Rute wählen und auf die Karte tippen.');
        const ok = await sicher(async () => { await planSpeichern({ lakeId: d.lake.id, von: d.von, bis: d.bis, rods }); return true; });
        if (ok) { toast('Plan gespeichert – am Wasser übernimmt Krisiu ihn.'); location.hash = d.zurueck; }
      },
      hp: halten(this, 'plan', async () => { await planLoeschen(d.lake.id, d.von, d.bis); toast('Plan gelöscht.'); location.hash = d.zurueck; }),
      planLoeschText: (st.muell === 'plan') ? 'Mülleimer antippen' : 'Plan löschen · 2 Sek. halten'
    });
  }
}
dcSeite(V, PlanRuten, async param => {
  const [lakeId, von, bis0] = String(param || '').split('~'), bis = bis0 || von;
  const lake = (await alleSeen()).find(l => l.id === lakeId);
  if (!lake || !/^\d{4}-\d{2}-\d{2}$/.test(von || '') || !/^\d{4}-\d{2}-\d{2}$/.test(bis)) return null;
  const map = await mapOf(lake.id);
  if (!map) { toast('Für ' + lake.name + ' gibt es noch keine Karte – ohne Karte lassen sich keine Ruten setzen.', { fehler: true }); return null; }
  const genau = await planGenau(lake.id, von, bis);
  const erg = sessionStorage.getItem('plan-ergebnis');
  return { lake, map, von, bis, genau, plan: genau || await planFuer(lake.id, von), platz: map.platz || null,
    spots: (await spotsOf(lake.id)).filter(s => s.x != null), zurueck: von === bis ? '#/PlanTag/' + lake.id + '~' + von : erg ? '#/PlanErgebnis/' + erg : '#/Planen' };
});
