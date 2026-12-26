// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Beobachtung.js.
export default function (DCLogic) {
class Component extends DCLogic {
// Beispiel im Entwurf (ACW, Ansitz läuft). Die App setzt See, Ansitz, Spots und Zeit ein, hört zu (Diktat) und speichert mit Wetter.
start() { return { kurz: 'ACW', wann: 'Heute · Ansitz läuft', pille: 'Ansitz läuft', zurueckLink: 'Ansitz.dc.html', listeLink: 'Beobachtungen.dc.html', listeText: 'Alle Beobachtungen · 3',
satz: 'Was siehst du? Ich merk’s mir – mit Uhrzeit und Wetter.', zeit: '2026-11-28T16:40', orte: ['Rinne', 'Spot Ost', 'Kuppe', 'tiefes Loch'],
text: 'Drei Springer kurz hintereinander am Damm, Richtung Insel.', bilder: [{ url: '/_blob/9af36610baebc0ceb4746e5858a2767c', alt: 'Foto' }] }; }
artenNamen() { return ['Karpfen springen', 'Fressblasen', 'Karpfen gesehen', 'Vögel', 'Wasser', 'Wetter', 'Andere Angler', 'Sonstiges']; }
artenKurz() { return ['Springen', 'Blasen', 'Gesehen', 'Vögel', 'Wasser', 'Wetter', 'Angler', 'Sonstiges']; }
artenZeichen() { return ['springen', 'blasen', 'gesehen', 'voegel', 'wasser', 'wetter', 'angler', 'sonstiges']; }
renderVals() {
const st = this.state || {}, S = this.start(), A = this.artenNamen();
const chipAn = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const mikAn = "display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px; flex: none; border-radius: 22px; border: 1px solid #00FF5E; background: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; white-space: nowrap; flex: none";
const mikAus = mikAn.replace('border: 1px solid #00FF5E; background: #00FF5E; color: #000000', 'border: 1px solid #00FF5E; background: #0f2a18; color: #ece8dc');
const art = st.art !== undefined ? st.art : 0, ort = st.ort !== undefined ? st.ort : -1;
const bilder = st.bilder || S.bilder;
const info = (t) => (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige(t); };
const woAuf = st.woAuf !== undefined ? st.woAuf : !this.jetztGilt();
const v = Object.assign({
kurz: S.kurz, wann: S.wann, pille: S.pille, zurueckLink: S.zurueckLink, listeLink: S.listeLink, listeText: S.listeText, satz: S.satz,
arten: A.map((t, i) => ({ text: t, kurz: this.artenKurz()[i], zk: this.artenZeichen()[i], p: i === art, k: () => this.setState({ art: i }) })),   // Felder mit Zeichen statt Text-Knöpfen
text: st.text !== undefined ? st.text : S.text, textAendern: (e) => this.setState({ text: e.target.value }),
diktieren: (e) => { if (e && e.preventDefault) e.preventDefault(); this.setState({ hoert: !st.hoert }); },
mikText: st.hoert ? 'Hört zu …' : 'Diktieren', mikStil: st.hoert ? mikAn : mikAus,
mikHinweis: st.hoert ? 'Sprich einfach – die App schreibt mit. Nochmal tippen zum Beenden.' : '',
foto: info('In der App öffnet sich hier die Kamera.'),
hatBilder: bilder.length > 0, bilder: bilder.map((b, i) => ({ url: b.url, alt: b.alt || 'Bild', weg: (e) => { if (e && e.preventDefault) e.preventDefault(); this.setState({ bilder: bilder.filter((x, j) => j !== i) }); } })),
zeit: S.zeit, zeitAendern: (e) => this.setState({ zeit: e.target.value }),
hatOrte: S.orte.length > 0, orte: ['kein Spot'].concat(S.orte).map((t, i) => ({ text: t, p: i - 1 === ort, s: i - 1 === ort ? chipAn : chipAus, k: () => this.setState({ ort: i - 1 }) })),
kontext: '',
woUm: (e) => { if (e && e.preventDefault) e.preventDefault(); this.setState({ woAuf: !woAuf }); },
speichern: (e) => { if (e && e.preventDefault) e.preventDefault(); this.zeige('Gemerkt – mit Wetter und Uhrzeit.'); },
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st));
// Wann · Wo ist zugeklappt, solange „jetzt, kein Spot“ stimmt – eine Zeile statt Feld und Spots (25.12.)
v.woAuf = woAuf; v.woAufText = woAuf ? 'true' : 'false'; v.woKnopf = woAuf ? 'Fertig' : 'Ändern';
const gewaehlt = (v.orte || []).filter(o => o.p)[0];
v.woText = (st.zeit ? this.zeitKurz(st.zeit) : this.jetztGilt() ? 'Jetzt' : this.zeitKurz(v.zeit)) + (v.hatOrte ? ' · ' + (gewaehlt ? gewaehlt.text : 'kein Spot') : '');
v.hatMikHinweis = !!v.mikHinweis;
return v;
}
jetztGilt() { return true; }
zeitKurz(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || '')); return m ? parseInt(m[3], 10) + '.' + parseInt(m[2], 10) + '. · ' + m[4] + ':' + m[5] + ' Uhr' : 'Jetzt'; }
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
