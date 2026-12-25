// 7e · Fisch nachtragen – 1:1 wie Entwurf FischNachtragen. Die Fische eines beendeten Ansitzes einzeln eintragen:
// Art, Gewicht, Uhrzeit, Foto, Rute. Erst damit zählen sie bei Rekorden, in „Meine Fänge“ und bei den Beißzeiten.
// Weg: #/FischNachtragen/<ansitz>. Kommt nach „Ansitz nachtragen“ (mit Karpfen) und aus der Auswertung („noch keine Uhrzeit“).
import V from '../vorlagen/FischNachtragen.js';
import mache from '../vorlagen/FischNachtragen.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions } from '../core/repo.js';
import { toLocalIso } from '../core/util.js';
import { toast, go, zurueckZu } from '../ui/app.js';
import { zahlen, rutenVon } from '../ui/daten.js';
import { auswahl, ruteKurz } from './Fang.js';
import { eingerichtet, fangNachtragen } from './fangfluss.js';
import { zeitraumKurz } from './Auswertung.js';

const ARTEN = ['Schuppi', 'Spiegler', 'Graser', 'Schleie', 'Andere'];
const tagUhr = iso => parseInt(iso.slice(8, 10), 10) + '.' + parseInt(iso.slice(5, 7), 10) + '. ' + iso.slice(11, 16) + ' Uhr';

class FischNachtragen extends mache(DCLogic) {
  start() {
    const d = this.props.daten;
    return { pille: d.lake.short + ' · ' + zeitraumKurz(d.s), zurueckLink: zurueckZu('FischNachtragen', '#/Logbuch'), nr: d.nr, von: d.von, zeitMin: d.min, zeitMax: d.max,
      ruten: d.ruten.map(r => ['Rute ' + r.nr].concat(ruteKurz(r).slice(0, 1)).join(' · ')) };
  }
  artenNamen() { return ARTEN; }
  async speichern() {
    const d = this.props.daten, st = this.state || {};
    if (this._speichert) return;
    if (st.art === undefined || st.art < 0) return this.zeige('Welcher Fisch war es?');
    const g = String(st.gewicht || '').replace(',', '.').trim();
    if (g && !(Number(g) > 0 && Number(g) < 150)) return this.zeige('Das Gewicht wirkt nicht plausibel.');
    // Ohne Uhrzeit wird nichts geraten: Der Fisch bleibt dann in der Anzahl des Ansitzes.
    if (!st.zeit) return this.zeige('Wann hat er gebissen? Ohne Uhrzeit bleibt der Fisch nur in der Anzahl.');
    if (st.zeit < d.min || st.zeit > d.max) return this.zeige('Die Uhrzeit liegt nicht im Ansitz (' + tagUhr(d.min) + ' bis ' + tagUhr(d.max) + ').');
    let art = ARTEN[st.art];
    if (art === 'Andere') { art = (window.prompt('Welcher Fisch?') || '').trim(); if (!art) return; }
    this._speichert = true;
    const rute = st.rute !== undefined && st.rute >= 0 ? d.ruten[st.rute] : null;
    const e = await fangNachtragen(d.s, { art, gewichtKg: g ? Number(g) : null, zeit: st.zeit, foto: st.foto || null, rute });
    this._speichert = false;
    if (!e) return;
    const rest = d.von - d.nr;
    if (rest > 0) {
      toast(art + ' gespeichert. Noch ' + rest + (rest === 1 ? ' Fisch.' : ' Fische.'));
      this.props.daten = await this.props.neuLaden();
      this.setState({ art: undefined, gewicht: '', zeit: '', rute: undefined, foto: null });
    } else { toast(d.von === 1 ? art + ' gespeichert.' : 'Alle ' + d.von + ' Fische eingetragen.'); go('Logbuch'); }
  }
  extra(st) {
    const halt = f => ev => { if (ev && ev.preventDefault) ev.preventDefault(); f(); };
    return {
      hatFoto: !!st.foto,
      foto: halt(() => auswahl('file', { accept: 'image/*' }, f => { if (f) this.setState({ foto: f }); })),   // ohne „capture“: Kamera oder Galerie – das Foto gibt es meist schon
      speichern: halt(() => this.speichern())
    };
  }
}

dcSeite(V, FischNachtragen, async param => {
  const s = await sessions.get(String(param || ''));
  if (!s || s.deletedAt || s.endTs == null) return null;
  const lake = await lakes.get(s.lakeId); if (!lake) return null;
  const da = (await zahlen(s)).eintraege.filter(e => e.type === 'fang').length;
  const nr = da + 1;
  return { s, lake, nr, von: Math.max(s.fishCount || 0, nr), min: toLocalIso(new Date(s.startTs)), max: toLocalIso(new Date(s.endTs)), ruten: rutenVon(s).filter(eingerichtet) };
});
