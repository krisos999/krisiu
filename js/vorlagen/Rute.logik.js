// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Rute.js.
export default function (DCLogic) {
class Component extends DCLogic {
gruppen() { return {"g0": {"multi": true, "init": [0, 3], "an": ["height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background-color: #00FF5E; cursor: pointer"], "aus": ["height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background: #141414; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background: #141414; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer"]}, "g1": {"multi": false, "init": [], "an": ["height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer"], "aus": ["height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", "height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer"]}}; }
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
const INFO = {"i0": "In der App öffnet sich hier die Kamera.", "i1": "In der App öffnet sich hier deine Galerie.", "i2": "In der App öffnet sich hier die Kamera."};
const info = {};
Object.keys(INFO).forEach((n) => { info[n] = (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige(INFO[n]); }; });
return Object.assign({ ch: ch, sw: sw, info: info, toastAn: !!st.toast, toastText: st.toast || '' }, this.aufzu(st), this.extra(st));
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
else sel[g] = (cur.length === 1 && cur[0] === i) ? [] : [i];
this.setState({ sel: sel });
}
// Köder und Montage sind zugeklappt; antippen zeigt die Auswahl (immer nur eine offen)
aufzu(st) {
const K = ['Boilie', 'Pop-up', 'Wafter', 'Fake-Mais', 'Tigernuss', 'Anderer'], M = ['Spinner-Rig', 'Multi-Rig', 'Kombi-Rig', 'Andere'];
const zu = 'M6 9l6 6 6-6', auf = 'M6 15l6-6 6 6';
const k = this.aktuell('g0').slice().sort((a, b) => a - b).map((i) => K[i]), m = this.aktuell('g1').map((i) => M[i]);
return {
koederOffen: st.auf === 'koeder', koederAuf: () => this.setState({ auf: st.auf === 'koeder' ? '' : 'koeder' }), koederKurz: k.join(' + ') || 'Auswählen', koederPfeil: st.auf === 'koeder' ? auf : zu,
montageOffen: st.auf === 'montage', montageAuf: () => this.setState({ auf: st.auf === 'montage' ? '' : 'montage' }), montageKurz: m[0] || 'Auswählen', montagePfeil: st.auf === 'montage' ? auf : zu
};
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
