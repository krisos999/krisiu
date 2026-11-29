// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/KeineKarte.js.
export default function (DCLogic) {
class Component extends DCLogic {
renderVals() {
const st = this.state || {};
return Object.assign({
text: 'Für den Baggersee Nord ist noch keine Karte auf dem Handy.', pille: 'Rute 1 · Spot', zurueckLink: 'RuteEinrichten.dc.html',
einlesen: (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige('In der App öffnet sich hier die Dateiauswahl.'); },
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st));
}
stile() { return { grau: "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; font: 600 18px/1 'Barlow Condensed', sans-serif; text-transform: uppercase; white-space: nowrap; letter-spacing: 0.14em; background: linear-gradient(180deg, #333333 0%, #161616 50%, #0b0b0b 100%); border: 0; border-radius: 5px; color: #f4f1e8; text-shadow: 0 1px 0 rgba(0,0,0,0.8), 0 -1px 0 rgba(255,255,255,0.25); box-shadow: 0 2px 0 rgba(0,0,0,0.8)", rot: "display: flex; align-items: center; justify-content: center; gap: 10px; height: 56px; box-sizing: border-box; font: 700 20px/1 'Barlow Condensed', sans-serif; text-transform: uppercase; white-space: nowrap; background: linear-gradient(180deg, #ff4a4a 0%, #d8141a 48%, #b20f14 100%); border: 0; border-radius: 5px; color: #ffffff; text-shadow: 0 1px 0 rgba(0,0,0,0.45), 0 -1px 0 rgba(255,255,255,0.35); box-shadow: 0 2px 0 rgba(0,0,0,0.7); transform: rotate(-0.6deg); letter-spacing: 0.16em" }; }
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
