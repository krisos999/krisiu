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
// Beispiel im Entwurf (frei erfunden). Die App baut dieselben Felder aus deinen echten Beobachtungen, dem Wetter dazu und deinen Bissen.
start() { return { kurz: 'ACW', wann: 'Alle Ansitze', zurueckLink: 'Logbuch.dc.html', neuLink: 'Beobachtung.dc.html', seen: ['Alle', 'ACW', 'ERLE', 'VSA'], seeWahl: 0,
satz: 'Auf „Karpfen springen“ folgte bei dir 3 von 4 Mal binnen 3 Stunden ein Biss. Wenn du das siehst: Ruten scharf machen.',
arten: [{ zk: 'springen', titel: 'Karpfen springen · 4×', wann: 'Meist Dämmerung (3 von 4) · Druck fallend (3 von 4) · 6–9 °C', danach: 'Biss binnen 3 h danach: 3 von 4', farbe: '#00FF5E' },
{ zk: 'blasen', titel: 'Fressblasen · 2×', wann: 'Nacht · Druck fallend (2 von 2) · 7 °C', danach: 'Biss binnen 3 h danach: 1 von 2', farbe: '#ece8dc' },
{ zk: 'voegel', titel: 'Vögel · 1×', wann: 'Tag · Druck stabil · 9 °C', danach: 'Biss binnen 3 h danach: 0 von 1', farbe: '#a39f93' }],
vergleich: 'Deine Fänge am ACW kamen 9 von 14 Mal bei fallendem Druck – deine Springer-Beobachtungen 3 von 4 Mal auch.',
tage: [{ titel: 'Heute · Sa 26.12.', mond: 'abnehmender Mond', zeilen: [
{ zk: 'springen', art: 'Karpfen springen', meta: '6:49 Uhr', see: 'ACW', text: 'Drei Springer kurz nacheinander, 60 m vor dem Schilf', wetter: '4 °C · 1004 hPa fallend · Wind SW 9 km/h', ansitz: true, biss: 'Biss nach 0:42 h · Spiegelkarpfen' },
{ zk: 'blasen', art: 'Fressblasen', meta: '4:49 Uhr', see: 'ACW', text: 'Blasenteppich über dem weichen Grund, zieht langsam nach Osten', wetter: '3 °C · 1005 hPa fallend · Wind SW 6 km/h', ansitz: true }] },
{ titel: 'Gestern · Fr 25.12.', mond: 'abnehmender Mond', zeilen: [
{ zk: 'voegel', art: 'Vögel', meta: '16:10 Uhr · Spot West', see: 'ACW', text: 'Haubentaucher jagen dicht am Ufer', wetter: '5 °C · 1009 hPa stabil · Wind W 11 km/h' }] },
{ titel: 'Do 24.12.', mond: 'Vollmond', zeilen: [
{ zk: 'wetter', art: 'Wetter', meta: '15:20 Uhr', see: 'VSA', text: 'Wind dreht auf Südwest, es wird milder', wetter: '6 °C · 1012 hPa fallend · Wind SW 14 km/h' },
{ zk: 'gesehen', art: 'Karpfen gesehen', meta: '5:49 Uhr', see: 'VSA', text: 'Ein großer Fisch rollt an der Oberfläche', wetter: '2 °C · 1015 hPa stabil · Wind S 5 km/h' },
{ zk: 'angler', art: 'Andere Angler', meta: '3:49 Uhr', see: 'VSA', text: '', wetter: '2 °C · 1015 hPa stabil · Wind S 4 km/h' }] }] }; }
renderVals() {
const st = this.state || {}, S = this.start();
const chipAn = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const wahl = st.see !== undefined ? st.see : S.seeWahl;
const weg = st.weg || [];
let nr = 0;
const tage = S.tage.map((t) => ({ titel: t.titel, mond: t.mond, zeilen: t.zeilen.map((b) => Object.assign({ i: nr++ }, b)).filter((b) => weg.indexOf(b.i) < 0) })).filter((t) => t.zeilen.length > 0);
const anzahl = tage.reduce((n, t) => n + t.zeilen.length, 0);
const blick = !!st.blick;
return Object.assign({
kurz: S.kurz, wann: S.wann, pille: anzahl + ' notiert', zurueckLink: S.zurueckLink, neuLink: S.neuLink, satz: S.satz, vergleich: S.vergleich, hatVergleich: !!S.vergleich,
// Krisius Blick: eine Zeile, Antippen klappt die Auswertung je Art auf
arten: S.arten.map((a) => Object.assign({ hatDanach: !!a.danach }, a)), hinweis: S.hinweis || '', hatHinweis: !!S.hinweis, hatBlick: S.arten.length > 0, ohneBlick: S.arten.length === 0, blickAuf: blick, blickKlick: () => this.setState({ blick: !blick }),
blickPfeil: 'flex: none; transition: transform 0.2s; transform: rotate(' + (blick ? 90 : 0) + 'deg)',
zeigSeen: S.seen.length > 1, zeigKopf: S.seen.length <= 1,   // Gewässer-Wahl sagt schon, was gezeigt wird – die Zeile darüber nur beim einzelnen Ansitz
seen: S.seen.map((t, i) => ({ text: t, p: i === wahl, s: i === wahl ? chipAn : chipAus, k: () => this.setState({ see: i }) })),
hatListe: anzahl > 0,
tage: tage.map((t) => ({ titel: t.titel, mond: t.mond, zeilen: t.zeilen.map((b, j) => this.zeile(b, j, S.seen.length > 1 && wahl === 0,
haltenFuer(this, 'b' + b.i, () => { this.setState({ weg: weg.concat([b.i]) }); this.zeige('Beobachtung gelöscht.'); }))) })),
toastAn: !!st.toast, toastText: st.toast || ''
}, this.extra(st));
}
// Eine Zeile im Tagebuch: Zeichen der Art, Uhrzeit (und Gewässer, wenn alle gezeigt werden), Notiz, Wetter in einer Zeile, Biss danach
zeile(b, j, mitSee, halt) {
const bilder = b.bilder || [];
return Object.assign({ zk: b.zk, art: b.art, meta: b.meta, see: b.see || '', hatSee: mitSee && !!b.see, text: b.text || '', hatText: !!b.text, wetter: b.wetter || '', hatWetter: !!b.wetter,
biss: b.biss || '', hatBiss: !!b.biss, keinBiss: !!b.ansitz && !b.biss,
bildUrl: bilder.length === 1 ? bilder[0].url : '', hatEinBild: bilder.length === 1, bilder: bilder.length > 1 ? bilder : [], hatBilder: bilder.length > 1,
rand: j ? '1px solid #2e2e2e' : '0' }, halt);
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
