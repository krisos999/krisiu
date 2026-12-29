// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Gewaesser.js.
export default function (DCLogic) {
class Component extends DCLogic {
renderVals() {
const st = this.state || {};
const d = this.daten(st);
const an = "display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; box-sizing: border-box; padding: 10px 14px; border-radius: 12px; border: 1px solid #00FF5E; background: #141414; color: #ece8dc; cursor: pointer";
const aus = an.replace('#00FF5E', '#2e2e2e');
const kurzAn = "display: flex; align-items: center; justify-content: center; min-width: 54px; height: 40px; box-sizing: border-box; padding: 0 8px; border-radius: 8px; background: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em";
const kurzAus = kurzAn.replace('background: #00FF5E; color: #000000', 'background: #2e2e2e; color: #ece8dc');
const chipAn = "height: 48px; border-radius: 10px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 20px/1 'Barlow Condensed', sans-serif; cursor: pointer";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const see = st.see === undefined ? d.see : st.see;
const ruten = st.ruten || d.ruten;
return Object.assign({
hinweis: d.hinweis,
seen: d.seen.map((l, i) => ({ kurz: l.kurz, name: l.name, p: i === see, s: i === see ? an : aus, kurzStil: i === see ? kurzAn : kurzAus, hakenStil: 'font: 700 18px/1 Barlow, sans-serif; color: #00FF5E; visibility: ' + (i === see ? 'visible' : 'hidden'), k: () => this.setState({ see: i, ruten: 0 }) })),
ruten: [1, 2, 3, 4].map((n) => ({ text: String(n), p: n === ruten, s: n === ruten ? chipAn : chipAus, k: () => this.setState({ ruten: n }) })),
rutenText: d.rutenText,
neu: (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige('In der App legst du hier ein neues Gewässer an.'); },
losLink: 'Countdown.dc.html', los: () => {},
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st, see, ruten));
}
daten(st) { const seen = [{ kurz: 'ACW', name: 'ACW Großer Weiher' }, { kurz: 'ERLE', name: 'Erle ACW' }, { kurz: 'VSA', name: 'VSA Angelsee' }]; return { seen: seen, see: 0, ruten: 2, hinweis: 'Ohne Standort – bitte selbst wählen.', rutenText: 'Wie beim letzten Ansitz am ' + seen[st.see || 0].kurz + ': Köder und Spots der Ruten sind schon eingetragen.' }; }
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
