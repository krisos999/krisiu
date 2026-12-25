// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/FischNachtragen.js.
export default function (DCLogic) {
class Component extends DCLogic {
// Beispiel im Entwurf (ACW, nachgetragener Ansitz mit 3 Karpfen). Die App setzt Ansitz, Zeitraum und Ruten ein und speichert den Fang.
start() { return { pille: 'ACW · 21.–22.11.', zurueckLink: 'Logbuch.dc.html', nr: 1, von: 3, zeitMin: '2026-11-21T15:00', zeitMax: '2026-11-22T11:00', ruten: ['Rute 1 · Spot West', 'Rute 2 · Spot Ost'] }; }
artenNamen() { return ['Schuppi', 'Spiegler', 'Graser', 'Schleie', 'Andere']; }
renderVals() {
const st = this.state || {}, S = this.start(), A = this.artenNamen();
const chipAn = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const fotoAus = "flex: none; display: flex; align-items: center; justify-content: center; gap: 8px; height: 56px; padding: 0 14px; box-sizing: border-box; border-radius: 12px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.1em; text-transform: uppercase; white-space: nowrap; cursor: pointer";
const fotoAn = fotoAus.replace('border: 1px solid #444444; background: #141414; color: #ece8dc', 'border: 1px solid #00FF5E; background: #0f2a18; color: #ece8dc');
const art = st.art !== undefined ? st.art : -1, rute = st.rute !== undefined ? st.rute : -1;
const halt = (f) => (e) => { if (e && e.preventDefault) e.preventDefault(); f(); };
const v = Object.assign({
pille: S.pille, zurueckLink: S.zurueckLink,
schrittText: 'Fisch ' + S.nr + ' von ' + S.von, fortschritt: Math.round((S.nr - 1) / Math.max(S.von, 1) * 100) + '%',
arten: A.map((t, i) => ({ text: t, p: i === art ? 'true' : 'false', s: i === art ? chipAn : chipAus, k: () => this.setState({ art: i }) })),
gewicht: st.gewicht !== undefined ? st.gewicht : '', gewichtNeu: (e) => this.setState({ gewicht: e.target.value }),
zeit: st.zeit !== undefined ? st.zeit : '', zeitNeu: (e) => this.setState({ zeit: e.target.value }), zeitMin: S.zeitMin, zeitMax: S.zeitMax,
hatRuten: S.ruten.length > 0, ruten: S.ruten.map((t, i) => ({ text: t, p: i === rute ? 'true' : 'false', s: i === rute ? chipAn : chipAus, k: () => this.setState({ rute: i === rute ? -1 : i }) })),
hatFoto: !!st.foto, foto: halt(() => this.setState({ foto: !st.foto })),
speichern: halt(() => this.zeige('Gespeichert – in der App geht es mit dem nächsten Fisch weiter.')),
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st));
v.fotoText = v.hatFoto ? 'Foto ✓' : 'Foto'; v.fotoStil = v.hatFoto ? fotoAn : fotoAus;
return v;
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
