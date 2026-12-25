// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Beobachtungen.js.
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
// Beispiel im Entwurf (ACW, alle Ansitze). Die App rechnet Krisius Blick aus deinen echten Beobachtungen, dem Wetter dazu und deinen Bissen.
start() { return { kurz: 'ACW', wann: 'Alle Ansitze', pille: 'Logbuch', zurueckLink: 'Logbuch.dc.html', neuLink: 'Beobachtung.dc.html', seen: ['Alle', 'ACW', 'VSA'], seeWahl: 1,
satz: 'Auf „Karpfen springen“ folgte bei dir 3 von 4 Mal binnen 3 Stunden ein Biss. Wenn du das siehst: Ruten scharf machen.',
arten: [{ titel: 'Karpfen springen · 4×', wann: 'Meist Dämmerung (3 von 4) · Druck fallend (3 von 4) · 6–9 °C', danach: 'Biss binnen 3 h danach: 3 von 4', farbe: '#00FF5E' },
{ titel: 'Fressblasen · 2×', wann: 'Nacht · Druck fallend (2 von 2) · 7 °C', danach: 'Biss binnen 3 h danach: 1 von 2', farbe: '#ece8dc' },
{ titel: 'Vögel · 1×', wann: 'Tag · Druck stabil · 9 °C', danach: 'Biss binnen 3 h danach: 0 von 1', farbe: '#a39f93' }],
vergleich: 'Deine Fänge am ACW kamen 9 von 14 Mal bei fallendem Druck – deine Springer-Beobachtungen 3 von 4 Mal auch.',
grundlage: 'Beruht auf: 7 Beobachtungen, Wetter vom DWD zu jedem Zeitpunkt, Bisse aus deinem Logbuch. Biss „danach“ zählt nur während eines Ansitzes.',
liste: [{ art: 'Karpfen springen', zeit: 'Mi 11.11. · 16:20', text: 'Drei Springer kurz hintereinander am Damm, Richtung Insel.', kontext: 'Druck fallend · 1004 hPa · 7 °C · Wind NO 9 km/h · Dämmerung · zunehmende Sichel', danach: 'Biss nach 0:50 h – Spiegelkarpfen', gut: true },
{ art: 'Fressblasen', zeit: 'Mi 11.11. · 21:05', text: 'Blasenteppich vor der Rinne.', kontext: 'Druck fallend · 1002 hPa · 7 °C · Wind NO 6 km/h · Nacht', danach: 'Kein Biss in den 3 Stunden danach', gut: false },
{ art: 'Vögel', zeit: 'Do 12.11. · 11:30', text: 'Kormoran fischt am tiefes Loch.', kontext: 'Druck stabil · 1003 hPa · 9 °C · Wind N 11 km/h · Tag', danach: 'Kein Biss in den 3 Stunden danach', gut: false }] }; }
renderVals() {
const st = this.state || {}, S = this.start();
const chipAn = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const wahl = st.see !== undefined ? st.see : S.seeWahl;
const weg = st.weg || [];
const liste = S.liste.map((b, i) => Object.assign({ i: i }, b)).filter((b) => weg.indexOf(b.i) < 0);
return Object.assign({
kurz: S.kurz, wann: S.wann, pille: S.pille, zurueckLink: S.zurueckLink, neuLink: S.neuLink, satz: S.satz, arten: S.arten, vergleich: S.vergleich, hatVergleich: !!S.vergleich, grundlage: S.grundlage,
zeigSeen: S.seen.length > 1, zeigKopf: S.seen.length <= 1,   // Gewässer-Wahl sagt schon, was gezeigt wird – die Zeile darüber nur beim einzelnen Ansitz
 seen: S.seen.map((t, i) => ({ text: t, p: i === wahl, s: i === wahl ? chipAn : chipAus, k: () => this.setState({ see: i }) })),
hatListe: liste.length > 0, leer: liste.length === 0, leerText: 'Noch keine Beobachtung. Was du am Wasser siehst, zählt – Springer, Blasen, Vögel. Ich werte es aus.',
liste: liste.map((b) => Object.assign({ art: b.art, zeit: b.zeit, text: b.text, hatText: !!b.text, bilder: [], hatBilder: false, kontext: b.kontext, danach: b.danach, danachFarbe: b.gut ? '#00FF5E' : '#a39f93' },
haltenFuer(this, 'b' + b.i, () => { this.setState({ weg: weg.concat([b.i]) }); this.zeige('Beobachtung gelöscht.'); }))),
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st));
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
