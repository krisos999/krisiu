// 3h · Beobachtung eintragen – 1:1 wie Entwurf Beobachtung. Text tippen oder diktieren (Spracherkennung des Handys),
// Foto dazu, Zeit und Spot. Gespeichert als Eintrag 'beobachtung'; Wetter holt die App wie bei Fängen nach.
// Wege: #/Beobachtung (laufender Ansitz), #/Beobachtung/a~<ansitz>, #/Beobachtung/g~<gewässer> (ohne Ansitz).
import V from '../vorlagen/Beobachtung.js';
import mache from '../vorlagen/Beobachtung.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions, entries, spotsOf } from '../core/repo.js';
import { savePhoto } from '../core/photos.js';
import { syncWeather } from '../core/weather-sync.js';
import { sag } from '../core/krisiu-texte.js';
import { toLocalIso } from '../core/util.js';
import { toast, sicher } from '../ui/app.js';
import { jetzt, alleSeen, laufenderAnsitz } from '../ui/daten.js';
import { ARTEN, artAus } from '../ui/beobachtung.js';
import { auswahl } from './Fang.js';
import { zeitraumKurz } from './Auswertung.js';

const Erkenner = window.SpeechRecognition || window.webkitSpeechRecognition;

class Beobachtung extends mache(DCLogic) {
  componentWillUnmount() { this.mikAus(); (this.state && this.state.bilder || []).forEach(b => URL.revokeObjectURL(b.url)); super.componentWillUnmount && super.componentWillUnmount(); }
  start() {
    const d = this.props.daten;
    return { kurz: d.lake.short, wann: d.wann, pille: d.pille, zurueckLink: d.zurueck, listeLink: d.liste, listeText: 'Alle Beobachtungen' + (d.anzahl ? ' · ' + d.anzahl : ''),
      satz: sag('beob.frage', {}, 'beob-frage'), zeit: d.zeit, orte: d.spots.map(s => s.name), text: '', bilder: [] };
  }
  artenNamen() { return ARTEN; }
  /** Läuft der Ansitz (oder gibt es keinen), gilt „jetzt“ – dann bleibt „Wann · Wo“ zugeklappt. Beim alten Ansitz ist es offen. */
  jetztGilt() { const s = this.props.daten.s; return !s || s.endTs == null; }
  /** Diktat: Spracherkennung des Handys schreibt ins Textfeld (an den vorhandenen Text angehängt).
   *  Pro Satz eine Runde (continuous ist auf Android-Chrome unzuverlässig: bricht ab oder doppelt Wörter); solange du sprichst,
   *  startet die nächste Runde von selbst. Geht die Erkennung nicht, springt die Tastatur auf – deren Mikrofon diktiert immer. */
  mikAn() {
    const feld = document.getElementById('beobtext');
    if (feld && document.activeElement === feld) feld.blur();   // sonst überschreibt das Feld den diktierten Text nicht
    if (!Erkenner) return this.tastatur('Tipp aufs Mikrofon deiner Tastatur und sprich – die App schreibt mit.');
    this._fest = ((this.state || {}).text || '').trim(); this._an = true;
    this.setState({ hoert: true, mikInfo: '' });
    this.runde(true);
  }
  runde(erste) {
    const r = new Erkenner(); this.rec = r; let gehoert = false;
    r.lang = 'de-DE'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    const dazu = (a, b) => (a && b ? a + ' ' + b : a || b).trim();
    r.onresult = ev => {
      if (this.rec !== r) return;
      const x = ev.results[ev.results.length - 1], t = ((x && x[0] && x[0].transcript) || '').trim();
      if (!t) return;
      gehoert = true;
      if (x.isFinal) { this._fest = dazu(this._fest, t); this.setState({ text: this._fest }); }
      else this.setState({ text: dazu(this._fest, t) });
    };
    r.onerror = ev => {
      if (this.rec !== r) return;
      const f = ev.error;
      if (f === 'aborted') return;
      if (f === 'no-speech') { if (erste) this.mikStopp('Nichts gehört – tipp nochmal und sprich gleich los.'); return; }
      this.rec = null; this._an = false;
      if (f === 'not-allowed') return this.tastatur('Mikrofon ist für die App gesperrt. Chrome → ⋮ → Einstellungen → Website-Einstellungen → Mikrofon → erlauben. Bis dahin: Mikrofon der Tastatur.');
      if (f === 'audio-capture') return this.mikStopp('Mikrofon ist belegt – läuft ein Anruf oder eine andere App?');
      if (f === 'network') return this.tastatur('Die Spracherkennung braucht Netz. Ohne Empfang: Mikrofon der Tastatur nehmen.');
      return this.tastatur('Die Spracherkennung vom Handy geht hier nicht (' + f + '). Tipp aufs Mikrofon deiner Tastatur.');
    };
    r.onend = () => {
      if (this.rec !== r) return;
      const st = this.state || {};
      if (this._an && gehoert) { try { this.runde(false); return; } catch (e) { /* weiter unten aus */ } }
      this.rec = null; this._an = false;
      if (st.hoert) this.setState({ hoert: false, text: this._fest });
    };
    let da = false;
    r.onstart = r.onaudiostart = () => { da = true; };
    try { r.start(); }
    catch (e) { this.rec = null; this._an = false; if (erste) this.tastatur('Die Spracherkennung startet nicht. Tipp aufs Mikrofon deiner Tastatur.'); else this.setState({ hoert: false }); return; }
    // Wächter: meldet sich die Erkennung gar nicht (z. B. Sprachdienst fehlt), nicht ewig „Hört zu“ zeigen. Während die
    // Mikrofon-Frage offen ist, länger warten.
    clearTimeout(this._wach);
    const wache = ms => { this._wach = setTimeout(() => {
      if (this.rec !== r || da) return;
      this.rec = null; this._an = false; try { r.abort(); } catch (e) { /* egal */ }
      this.tastatur('Die Spracherkennung vom Handy meldet sich nicht. Tipp aufs Mikrofon deiner Tastatur.');
    }, ms); };
    if (!erste) return wache(6000);
    try { navigator.permissions.query({ name: 'microphone' }).then(x => wache(x.state === 'granted' ? 6000 : 30000), () => wache(15000)); }
    catch (e) { wache(15000); }
  }
  /** Aus, Meldung zeigen und das Textfeld öffnen – dann ist das Tastatur-Mikrofon nur einen Tipp entfernt. */
  tastatur(t) {
    this.mikStopp(t);
    const feld = document.getElementById('beobtext');
    if (feld) setTimeout(() => { try { feld.focus(); const n = feld.value.length; feld.setSelectionRange(n, n); } catch (e) { /* egal */ } }, 50);
  }
  mikStopp(t) { this.mikAus(); this.setState({ hoert: false, mikInfo: t || '' }); if (t) this.zeige(t); }
  mikAus() { clearTimeout(this._wach); this._an = false; if (this.rec) { const r = this.rec; this.rec = null; try { r.stop(); } catch (e) { /* schon aus */ } } }
  bildWaehlen(art) {
    auswahl('file', art === 'Foto' ? { accept: 'image/*', capture: 'environment' } : { accept: 'image/*' }, f => {
      if (!f) return;
      const st = this.state || {};
      this.setState({ bilder: (st.bilder || []).concat([{ file: f, url: URL.createObjectURL(f), alt: art }]) });
    });
  }
  async speichern() {
    const d = this.props.daten, st = this.state || {};
    if (this._speichert) return;
    const text = (st.text || '').trim(), bilder = st.bilder || [];
    const art = st.art !== undefined ? ARTEN[st.art] : artAus(text);
    if (!text && st.art === undefined && !bilder.length) return this.zeige('Schreib kurz, was du gesehen hast – oder wähl oben eine Art.');
    this._speichert = true; this.mikAus();
    const ort = st.ort !== undefined && st.ort >= 0 ? d.spots[st.ort] : null;
    const e = await sicher(() => entries.save({ type: 'beobachtung', lakeId: d.lake.id, sessionId: d.s ? d.s.id : null, time: st.zeit || d.zeit,
      kind: art || 'Sonstiges', notes: text || null, spotId: ort ? ort.id : null, spotName: ort ? ort.name : null }));
    if (e) for (const b of bilder) await sicher(() => savePhoto(e.id, b.file));
    this._speichert = false;
    if (!e) return;
    syncWeather();
    toast(sag('beob.gemerkt', {}, 'beob-' + e.id));
    location.hash = d.zurueck;
  }
  extra(st) {
    const d = this.props.daten, halt = f => ev => { if (ev && ev.preventDefault) ev.preventDefault(); f(); };
    const text = st.text !== undefined ? st.text : '';
    const geraten = st.art === undefined ? ARTEN.indexOf(artAus(text)) : st.art;   // Art aus dem Text vorschlagen, bis du selbst wählst
    const v = {};
    const chipAn = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
    const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
    v.arten = ARTEN.map((t, i) => ({ text: t, p: i === geraten, s: i === geraten ? chipAn : chipAus, k: () => this.setState({ art: i }) }));
    v.text = text;
    v.diktieren = halt(() => (st.hoert ? (this.mikAus(), this.setState({ hoert: false })) : this.mikAn()));   // beim Beenden bleibt stehen, was du siehst
    v.mikHinweis = st.hoert ? 'Sprich einfach – die App schreibt mit. Nochmal tippen zum Beenden.' : st.mikInfo ? st.mikInfo : Erkenner ? '' : 'Mikrofon deiner Tastatur benutzen.';
    v.foto = halt(() => this.bildWaehlen('Foto'));
    const bilder = st.bilder || [];
    v.hatBilder = bilder.length > 0;
    v.bilder = bilder.map((b, i) => ({ url: b.url, alt: b.alt, weg: halt(() => { URL.revokeObjectURL(b.url); this.setState({ bilder: bilder.filter((x, j) => j !== i) }); }) }));
    v.zeit = st.zeit || d.zeit;
    v.hatOrte = d.spots.length > 0;
    v.kontext = d.lake.lat != null ? '' : 'Das Gewässer hat keine Lage – ohne Wetter, nur Zeit und Text.';
    v.speichern = halt(() => this.speichern());
    return v;
  }
}

dcSeite(V, Beobachtung, async param => {
  const [art, id] = String(param || '').split('~');
  let s = null, lake = null;
  if (art === 'a') { s = await sessions.get(id); if (!s || s.deletedAt) s = null; }
  else if (art === 'g') lake = (await alleSeen()).find(l => l.id === id) || null;
  else s = await laufenderAnsitz();
  if (s) lake = await lakes.get(s.lakeId);
  if (!lake) lake = (await alleSeen())[0];
  if (!lake) return null;
  const laeuft = s && s.endTs == null;
  const zeit = !s || laeuft ? jetzt() : toLocalIso(new Date(s.endTs));
  const liste = s ? '#/Beobachtungen/a~' + s.id : '#/Beobachtungen/g~' + lake.id;
  const anzahl = (await entries.list()).filter(e => e.type === 'beobachtung' && (s ? e.sessionId === s.id : e.lakeId === lake.id)).length;
  return {
    s, lake, zeit, liste, anzahl, spots: await spotsOf(lake.id),
    wann: laeuft ? 'Heute · Ansitz läuft' : s ? 'Ansitz ' + zeitraumKurz(s) : 'ohne Ansitz',
    pille: laeuft ? 'Ansitz läuft' : s ? 'Ansitz' : 'Beobachtungen',
    zurueck: laeuft ? '#/Ansitz' : liste
  };
}, { auch: ['beobachtung'] });
