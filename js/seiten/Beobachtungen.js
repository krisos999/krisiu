// 7e · Beobachtungen – 1:1 wie Entwurf Beobachtungen. Pro Ansitz (#/Beobachtungen/a~<ansitz>) oder pro Gewässer
// (#/Beobachtungen/g~<gewässer>, g~alle). Krisius Blick rechnet aus den echten Einträgen: Wetter dazu, Biss danach, Vergleich mit Fängen.
import V from '../vorlagen/Beobachtungen.js';
import mache from '../vorlagen/Beobachtungen.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions, entries } from '../core/repo.js';
import { photosOf, removePhoto } from '../core/photos.js';
import { sag } from '../core/krisiu-texte.js';
import { go, toast, sicher } from '../ui/app.js';
import { alleSeen } from '../ui/daten.js';
import { halten } from '../ui/halten.js';
import { beobLaden, auswerten, listenZeile } from '../ui/beobachtung.js';
import { zeitraumKurz } from './Auswertung.js';

class Beobachtungen extends mache(DCLogic) {
  async componentDidMount() { await this.zeilenLaden(); }
  async zeilenLaden() {
    const d = this.props.daten; if (!d) return;
    const zeilen = []; for (const b of d.beob) zeilen.push(await listenZeile(b, d.bisse));
    this.setState({ zeilen });
  }
  async weg(id) {
    for (const p of await photosOf(id)) await removePhoto(p.id);
    if (await sicher(() => entries.remove(id))) { this.props.daten = await this.props.neuLaden(); await this.zeilenLaden(); toast('Beobachtung gelöscht.'); }
  }
  start() {
    const d = this.props.daten, A = d.A;
    return { kurz: d.kurz, wann: d.wann, pille: d.pille, zurueckLink: d.zurueck, neuLink: d.neu, seen: d.seenChips, seeWahl: d.seeWahl,
      satz: A.satz, arten: A.arten, vergleich: A.vergleich, grundlage: A.grundlage, liste: [] };
  }
  extra(st) {
    const d = this.props.daten, zeilen = st.zeilen || [];
    return {
      seen: d.seenChips.map((t, i) => ({ text: t, p: i === d.seeWahl, s: this.chip(i === d.seeWahl), k: () => go('Beobachtungen', 'g~' + (i ? d.seen[i - 1].id : 'alle')) })),
      hatListe: zeilen.length > 0, leer: !d.beob.length, leerText: sag('beob.leer', {}, 'beob-leer-liste'),
      liste: zeilen.map(z => Object.assign({}, z, halten(this, 'b:' + z.id, () => this.weg(z.id))))
    };
  }
  chip(an) {
    const chipAn = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
    return an ? chipAn : chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
  }
}

dcSeite(V, Beobachtungen, async param => {
  const [art, id] = String(param || '').split('~');
  const seen = await alleSeen();
  if (!seen.length) return null;
  let s = null, lake = null;
  if (art === 'a') { s = await sessions.get(id); if (!s || s.deletedAt) s = null; }
  if (s) lake = await lakes.get(s.lakeId);
  else if (art === 'g' && id !== 'alle') lake = seen.find(l => l.id === id) || null;
  const { beob, bisse } = await beobLaden(s ? { sessionId: s.id } : { lakeIds: lake ? [lake.id] : null });
  const laeuft = s && s.endTs == null;
  const A = auswerten(beob, bisse, { seeText: lake ? 'am ' + lake.short : '' });
  const neuSee = lake || seen[0];
  return {
    s, lake, seen, beob, bisse, A,
    kurz: lake ? lake.short : 'Alle', wann: s ? (laeuft ? 'Heute · Ansitz läuft' : 'Ansitz ' + zeitraumKurz(s)) : 'Alle Ansitze',
    pille: s ? (laeuft ? 'Ansitz läuft' : 'Auswertung') : 'Logbuch',
    zurueck: s ? (laeuft ? '#/Ruten' : '#/Auswertung/' + s.id) : '#/Logbuch',
    neu: s ? '#/Beobachtung/a~' + s.id : '#/Beobachtung/g~' + neuSee.id,
    seenChips: s ? [] : ['Alle'].concat(seen.map(l => l.short)), seeWahl: s ? 0 : lake ? seen.indexOf(lake) + 1 : 0
  };
}, { auch: ['beobachtungen'] });
