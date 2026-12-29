// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Logbuch.js.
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
gruppen() { return {"g0": {"multi": false, "init": [0], "an": ["height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer", "height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer", "height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer"], "aus": ["height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #444444; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background: #141414; cursor: pointer", "height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer"]}}; }
renderVals() {
const st = this.state || {};
const G = this.gruppen();
const ch = {};
Object.keys(G).forEach((g) => {
const cur = this.aktuell(g);
G[g].an.forEach((_, i) => {
const an = cur.indexOf(i) >= 0;
ch[g + '_' + i] = { s: an ? G[g].an[i] : G[g].aus[i], p: an, k: () => this.wahl(g, i) };
});
});
const swAn = st.sw || {};
const SW = {};
const sw = {};
Object.keys(SW).forEach((w) => {
const an = swAn[w] === undefined ? SW[w] : swAn[w];
sw[w] = { p: an, s: an ? "position: relative; width: 50px; height: 30px; flex: none; box-sizing: border-box; padding: 0; border: 0; border-radius: 999px; background: #00FF5E; cursor: pointer" : "position: relative; width: 50px; height: 30px; flex: none; box-sizing: border-box; padding: 0; border: 1px solid #444444; border-radius: 999px; background: #2e2e2e; cursor: pointer", knopf: an ? "position: absolute; right: 3px; top: 3px; width: 24px; height: 24px; border-radius: 50%; background: #000000" : "position: absolute; left: 3px; top: 3px; width: 22px; height: 22px; border-radius: 50%; background: #a39f93", k: () => this.setState({ sw: Object.assign({}, this.state && this.state.sw, { [w]: !an }) }) };
});
const INFO = {};
const info = {};
Object.keys(INFO).forEach((n) => { info[n] = (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige(INFO[n]); }; });
const weg = (n, text) => () => { let ja = true; if (text) { try { ja = window.confirm(text); } catch (x) {} } if (ja) { this.setState({ ['ohne' + n]: true }); this.zeige('Ansitz gelöscht.'); } };
const h1 = Object.assign({ da: !st.ohne1 }, haltenFuer(this, 'a1', weg(1, null))), h2 = Object.assign({ da: !st.ohne2 }, haltenFuer(this, 'a2', weg(2, 'Diesen Ansitz löschen? 14 Fänge gehen mit weg.')));
return Object.assign({ beobLink: 'Beobachtungen.dc.html', beobText: '7 notiert', ch: ch, sw: sw, info: info, h1: h1, h2: h2, toastAn: !!st.toast, toastText: st.toast || '' }, this.extra(st));
}
aktuell(g) {
const st = this.state || {};
const x = this.aktuellSpezial ? this.aktuellSpezial(g, st) : null;
if (x) return x;
return (st.sel && st.sel[g]) || this.gruppen()[g].init;
}
wahl(g, i) {
if (this.wahlSpezial && this.wahlSpezial(g, i)) return;
const G = this.gruppen()[g];
const sel = Object.assign({}, (this.state && this.state.sel) || {});
const cur = this.aktuell(g).slice();
if (G.multi) { const j = cur.indexOf(i); if (j >= 0) cur.splice(j, 1); else cur.push(i); sel[g] = cur; }
else sel[g] = [i];
this.setState({ sel: sel });
}
zeige(t) {
this.setState({ toast: t });
clearTimeout(this._t);
this._t = setTimeout(() => this.setState({ toast: '' }), 2600);
}
componentWillUnmount() { clearTimeout(this._t); }
extra(st) {
const i = this.aktuell('g0')[0];
return { zeigListe: i < 2, leer: i >= 2, leerText: 'Am ' + ['', '', 'ERLE', 'VSA'][i] + ' hast du noch keinen Ansitz gespeichert.' };
}
}
return Component;
}
