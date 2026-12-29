// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Mehr.js.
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
renderVals() {
const st = this.state || {};
const info = (t) => (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige(t); };
const an = st.pushAn === undefined ? true : st.pushAn;
return Object.assign({
// ACW, Erle und VSA sind fest eingebaut und lassen sich nicht löschen; selbst angelegte Gewässer schon (Beispiel: BSN) – 2 Sekunden halten, dann Mülleimer.
seen: [Object.assign({ kurz: 'ACW', name: 'ACW Großer Weiher', info: 'Weiher · Wetter ✓ · Karte ✓ · 6 Spots' }, OHNE_HALTEN), Object.assign({ kurz: 'ERLE', name: 'Erle ACW', info: 'Weiher · Wetter ✓ · ohne Karte' }, OHNE_HALTEN), Object.assign({ kurz: 'VSA', name: 'VSA Angelsee', info: 'Baggersee · Wetter ✓ · Karte ✓ · 5 Spots' }, OHNE_HALTEN),
  Object.assign({ kurz: 'BSN', name: 'Baggersee Nord', info: 'Baggersee · Wetter ✓ · ohne Karte' }, haltenFuer(this, 'see:BSN', () => { this.setState({ ohneBsn: true }); this.zeige('Baggersee Nord gelöscht.'); }))].filter(x => !(st.ohneBsn && x.kurz === 'BSN')),
hatLoeschbar: !st.ohneBsn,
startTitel: 'Eingelesen ✓ – Spots und Tiefen für ACW und VSA', startRand: '#00FF5E', startKnopf: this.stile().grau,
einlesen: info('In der App öffnet sich hier die Dateiauswahl.'), sichern: info('In der App wird hier die Sicherung als Datei gespeichert.'), sicherungText: 'Letzte Sicherung: vor 12 Tagen (13.12.).', csv: info('In der App wird hier die Tabelle gespeichert.'),
pushInfo: an ? 'An ✓ – welche Meldungen kommen, stellst du im Beißphasen-Wecker ein.' : 'Biss- und Sprechen-Mitteilung gehen auch so. Für Wecker, Front-Warnung und „daheim melden“: Adresse deines Cloudflare-Servers eintragen.',
server: an ? 'https://krisiu.beispiel.workers.dev' : '', pushAn: an, pushKnopf: an ? 'Neu verbinden' : 'Mitteilungen einschalten',
pushStil: an ? this.stile().grau : this.stile().rot,
farbeHellAn: (st.farbe || 'hell') === 'hell', farbeDunkelAn: st.farbe === 'dunkel', farbeHell: () => this.setState({ farbe: 'hell' }), farbeDunkel: () => this.setState({ farbe: 'dunkel' }),
farbeHellStil: (st.farbe || 'hell') === 'hell' ? "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer" : "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer", farbeDunkelStil: st.farbe === 'dunkel' ? "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer" : "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer",
pushEin: (e) => { if (e && e.preventDefault) e.preventDefault(); this.setState({ pushAn: true }); this.zeige('Mitteilungen sind an ✓'); },
pushTest: info('Test verschickt – gleich kommt die Mitteilung.'),
pushAus: (e) => { if (e && e.preventDefault) e.preventDefault(); this.setState({ pushAn: false }); this.zeige('Mitteilungen sind aus.'); },
appInfo: 'Installiert ✓', kannInstall: false, installieren: info('In der App kommt hier die Frage des Handys.'),
version: 'Krisiu 0.9 · Wetter: Deutscher Wetterdienst über Bright Sky, Ersatz Open-Meteo (CC BY 4.0) · Krisiu mit festen Regeln',
technik: info('In der App öffnet sich hier der Technik-Test.'),
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st));
}
stile() { return { grau: "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; font: 600 18px/1 'Barlow Condensed', sans-serif; text-transform: uppercase; white-space: nowrap; letter-spacing: 0.14em; background: linear-gradient(180deg, #333333 0%, #161616 50%, #0b0b0b 100%); border: 0; border-radius: 5px; color: #f4f1e8; text-shadow: 0 1px 0 rgba(0,0,0,0.8), 0 -1px 0 rgba(255,255,255,0.25); box-shadow: 0 2px 0 rgba(0,0,0,0.8)", rot: "display: flex; align-items: center; justify-content: center; gap: 10px; height: 56px; box-sizing: border-box; font: 700 20px/1 'Barlow Condensed', sans-serif; text-transform: uppercase; white-space: nowrap; background: linear-gradient(180deg, #ff4a4a 0%, #d8141a 48%, #b20f14 100%); border: 0; border-radius: 5px; color: #ffffff; text-shadow: 0 1px 0 rgba(0,0,0,0.45), 0 -1px 0 rgba(255,255,255,0.35); box-shadow: 0 2px 0 rgba(0,0,0,0.7); letter-spacing: 0.16em" }; }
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
