// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/PlanRuten.js.
export default function (DCLogic) {
// Löschen wie am Handy gewohnt: 2 Sekunden gedrückt halten → Mülleimer erscheint → antippen. Kurz tippen bleibt normales Tippen.
function haltenFuer(self, k, weg) {
  const st = self.state || {}, drueckt = st.drueckt === k, muell = st.muell === k;
  const stop = () => { clearTimeout(self._halt); self._halt = null; if ((self.state || {}).drueckt === k) self.setState({ drueckt: null }); };
  const aus = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } };
  return {
    runter: (e) => {
      if ((e.button || 0) > 0 || muell) return;
      clearTimeout(self._halt); self._hx = e.clientX; self._hy = e.clientY; self._lang = false;
      self.setState({ drueckt: k, muell: null });
      self._halt = setTimeout(() => { self._halt = null; self._lang = true; self.setState({ drueckt: null, muell: k }); try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) { /* ohne Vibration */ } }, 2000);
    },
    bewegt: (e) => { if (self._halt && Math.hypot(e.clientX - self._hx, e.clientY - self._hy) > 12) stop(); },
    hoch: () => { stop(); if (self._lang) { self._lang = false; self._schluckBis = Date.now() + 600; } },
    menue: (e) => { e.preventDefault(); },
    klick: (e) => { if (Date.now() < (self._schluckBis || 0)) { self._schluckBis = 0; aus(e); return; } if (muell) { aus(e); self.setState({ muell: null }); } },
    weg: (e) => { aus(e); self._schluckBis = 0; self.setState({ muell: null }); weg(); },
    drueckt: drueckt, muell: muell,
    fuell: 'position: absolute; left: 0; top: 0; bottom: 0; width: 100%; pointer-events: none; background: rgba(255, 59, 48, 0.28); transform-origin: left center; transform: scaleX(' + (drueckt ? 1 : 0) + '); transition: ' + (drueckt ? 'transform 2s linear' : 'none')
  };
}
const OHNE_HALTEN = { runter: () => {}, bewegt: () => {}, hoch: () => {}, menue: () => {}, klick: () => {}, weg: () => {}, drueckt: false, muell: false, fuell: 'display: none' };
class Component extends DCLogic {
// Beispiel im Entwurf; die App liefert echte Karte, Spots und den gespeicherten Plan.
start() { return { kurz: 'ACW', wann: 'Mo 30.11.', zurueckLink: 'PlanTag.dc.html', hatPlan: false, tippLink: 'RutenTipp.dc.html',
ruten: [{ x: 99.3, y: 182.2, name: 'Spot West', m: 110, koeder: [0] }, { x: 139.4, y: 175.6, name: 'Spot Ost', m: 200, koeder: [1] }] }; }
koederNamen() { return ['Boilie', 'Pop-up', 'Wafter', 'Fake-Mais', 'Tigernuss']; }
ruten() { const st = this.state || {}; return st.ruten || this.start().ruten; }
setze(ruten, mehr) { this.setState(Object.assign({ ruten: ruten }, mehr || {})); }
// Tipp auf die Karte: Lage der gewählten Rute in Bildpunkten der Karte (342 × 400)
tipp(e) {
const r = e.currentTarget.getBoundingClientRect(), f = r.width / 342; const x = (e.clientX - r.left) / f - 1, y = (e.clientY - r.top) / f - 1;
const st = this.state || {}, a = st.aktiv || 0, ruten = this.ruten().map((q) => Object.assign({}, q));
ruten[a] = Object.assign(ruten[a] || { koeder: [] }, this.ort(x, y, e.massstab || f)); this.setze(ruten);
}
ort(x, y, f) { return { x: x, y: y, name: '', m: null }; }
renderVals() {
const ansicht = (this.state || {}).ansicht || 'luft', tabAn = "flex: none; display: flex; align-items: center; justify-content: center; padding: 0 11px; border: 0; border-radius: 13px; font: 700 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: #00FF5E; color: #000000", tabAus = "flex: none; display: flex; align-items: center; justify-content: center; padding: 0 11px; border: 0; border-radius: 13px; font: 600 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: transparent; color: #ece8dc";   // Kartenansicht: luft | tiefe | kontur
const st = this.state || {}, S = this.start(), ruten = this.ruten(), a = Math.min(st.aktiv || 0, ruten.length - 1), K = this.koederNamen();
const chipAn = "height: 44px; padding: 0 15px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; white-space: nowrap; cursor: pointer";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const pin = (an) => 'position: absolute; width: 0; height: 0; pointer-events: none; z-index: ' + (an ? 2 : 1), punkt = (an) => 'position: absolute; left: -5px; top: -5px; width: 10px; height: 10px; box-sizing: border-box; border-radius: 50%; border: 2px solid #000000; background: ' + (an ? '#00FF5E; box-shadow: 0 0 0 3px rgba(0, 255, 94, 0.35)' : '#ece8dc'), zahl = (an) => "position: absolute; left: 5px; bottom: 3px; font: 700 15px/1 'Barlow Condensed', sans-serif; color: " + (an ? '#00FF5E' : '#ece8dc') + '; text-shadow: 0 0 3px #000000, 0 0 3px #000000, 0 0 2px #000000; white-space: nowrap';
const akt = ruten[a] || { koeder: [] };
const gesetzt = akt.x !== undefined && akt.x !== null;
return Object.assign({
kurz: S.kurz, wann: S.wann, zurueckLink: S.zurueckLink, hatPlan: S.hatPlan, luftbild: true, tippLink: S.tippLink,
tippen: (e) => this.tipp(e),
ruten: ruten.map((q, i) => ({ text: 'Rute ' + (i + 1), p: i === a, s: i === a ? chipAn : chipAus, k: () => this.setState({ aktiv: i }) })),
kannMehr: ruten.length < 4, kannWeniger: ruten.length > 1, mehrStil: chipAus,
mehr: () => this.setze(ruten.concat([{ koeder: [] }]), { aktiv: ruten.length }),
weniger: () => this.setze(ruten.slice(0, -1), { aktiv: Math.min(a, ruten.length - 2) }),
pins: ruten.map((q, i) => ({ nr: i + 1, s: pin(i === a) + '; left: ' + q.x + 'px; top: ' + q.y + 'px' + (q.x === undefined || q.x === null ? '; display: none' : ''), punkt: punkt(i === a), zahl: zahl(i === a) })),
aktivTitel: 'Rute ' + (a + 1), aktivText: gesetzt ? [akt.name || 'Eigene Stelle', akt.m ? akt.m + ' m vom Platz' : null].filter(Boolean).join(' · ') : 'Noch nicht gesetzt',
koeder: K.map((t, i) => { const an = (akt.koeder || []).indexOf(i) >= 0; return { text: t, p: an, s: an ? chipAn : chipAus, k: () => { const neu = ruten.map((q) => Object.assign({}, q)); const k = (neu[a].koeder || []).slice(); const j = k.indexOf(i); if (j >= 0) k.splice(j, 1); else k.push(i); neu[a].koeder = k; this.setze(neu); } }; }),
speichern: (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige('Plan gespeichert – am Wasser übernimmt Krisiu ihn.'); },
hp: haltenFuer(this, 'plan', () => this.zeige('In der App wird der Plan jetzt gelöscht.')), planLoeschText: (st.muell === 'plan') ? 'Mülleimer antippen' : 'Plan löschen · 2 Sek. halten',
loeschen: (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige('In der App wird der Plan gelöscht.'); },
toastAn: !!st.toast, toastText: st.toast || ''
}, {
hatTiefe: true, zeigTiefe: ansicht === 'tiefe', tiefeVon: '0,75 m', tiefeBis: '3,5 m',
legendeStil: "position: absolute; left: 10px; bottom: 22px; display: flex; align-items: center; gap: 6px; height: 22px; box-sizing: border-box; padding: 0 8px; border-radius: 11px; background: rgba(0, 0, 0, 0.78); border: 1px solid #444444; font: 600 11.5px/1 Barlow, sans-serif; color: #ece8dc; white-space: nowrap; pointer-events: none",
tabLuft: ansicht === 'luft' ? tabAn : tabAus, tabTiefe: ansicht === 'tiefe' ? tabAn : tabAus, hatHot: true, zeigHot: ansicht === 'hot', tabHot: ansicht === 'hot' ? tabAn : tabAus, zeigeHot: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'hot' }); }, hotGrund: true, hotHinweis: 'nur wo dein Boot gefahren ist', hotLegendeStil: "position: absolute; left: 10px; bottom: 22px; display: flex; flex-direction: column; gap: 5px; box-sizing: border-box; padding: 6px 9px; border-radius: 10px; background: rgba(0, 0, 0, 0.78); border: 1px solid #444444; font: 600 11.5px/1.1 Barlow, sans-serif; color: #ece8dc; white-space: nowrap; pointer-events: none", hotArten: [{ t: 'Kante', s: "display: inline-block; flex: none; width: 10px; height: 10px; background: #00FF5E; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" }, { t: 'Kuppe', s: "display: inline-block; flex: none; width: 11px; height: 10px; background: #FFE14D; clip-path: polygon(50% 0, 100% 100%, 0 100%)" }, { t: 'Rinne', s: "display: inline-block; flex: none; width: 11px; height: 10px; background: #5CE1E6; clip-path: polygon(0 0, 100% 0, 50% 100%)" }],
zeigeLuft: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'luft' }); },
zeigeTiefe: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'tiefe' }); }
}, this.extra(st, ruten, a));
}
zeige(t) {
this.setState({ toast: t });
clearTimeout(this._t);
this._t = setTimeout(() => this.setState({ toast: '' }), 2600);
}
componentWillUnmount() { clearTimeout(this._t); }
extra(st) { return {}; }
}
return Component;
}
