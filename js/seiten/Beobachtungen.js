// 7e · Beobachtungen – 1:1 wie Entwurf Beobachtungen. Pro Ansitz (#/Beobachtungen/a~<ansitz>) oder pro Gewässer
// (#/Beobachtungen/g~<gewässer>, g~alle). Tagebuch nach Tagen; Krisius Blick (eine Zeile, klappt auf) rechnet aus den echten Einträgen:
// Wetter dazu, Biss danach, Vergleich mit Fängen.
import V from '../vorlagen/Beobachtungen.js';
import mache from '../vorlagen/Beobachtungen.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions, entries } from '../core/repo.js';
import { photosOf, removePhoto } from '../core/photos.js';
import { go, toast, sicher } from '../ui/app.js';
import { alleSeen } from '../ui/daten.js';
import { halten } from '../ui/halten.js';
import { beobLaden, auswerten, listenZeile, tagTitel } from '../ui/beobachtung.js';
import { zeitraumKurz } from './Auswertung.js';

class Beobachtungen extends mache(DCLogic) {
  async componentDidMount() { await this.zeilenLaden(); }
  componentWillUnmount() { super.componentWillUnmount(); this.bilderFrei(); }
  bilderFrei() { (this._urls || []).forEach(u => URL.revokeObjectURL(u)); this._urls = []; }
  async zeilenLaden() {
    const d = this.props.daten; if (!d) return;
    const kurz = {}; d.seen.forEach(l => { kurz[l.id] = l.short; });
    const zeilen = []; for (const b of d.beob) zeilen.push(await listenZeile(b, d.bisse, kurz[b.lakeId] || ''));
    this.bilderFrei(); this._urls = [].concat(...zeilen.map(z => z.bilder.map(i => i.url)));
    this.setState({ zeilen });
  }
  async weg(id) {
    for (const p of await photosOf(id)) await removePhoto(p.id);
    if (await sicher(() => entries.remove(id))) { this.props.daten = await this.props.neuLaden(); await this.zeilenLaden(); toast('Beobachtung gelöscht.'); }
  }
  start() {
    const d = this.props.daten, A = d.A;
    return { kurz: d.kurz, wann: d.wann, zurueckLink: d.zurueck, neuLink: d.neu, seen: d.seenChips, seeWahl: d.seeWahl,
      satz: A.satz, arten: A.arten, vergleich: A.vergleich, hinweis: A.hinweis, tage: [] };
  }
  extra(st) {
    const d = this.props.daten, zeilen = st.zeilen || [];
    const mitSee = d.seenChips.length > 1 && d.seeWahl === 0;   // Gewässer nur nennen, wenn alle gezeigt werden
    const tage = [];   // Tagebuch: neueste zuerst, ein Kasten je Tag; der Mond steht einmal am Tag
    zeilen.forEach(z => {
      let t = tage[tage.length - 1];
      if (!t || t.key !== z.tag) { t = { key: z.tag, titel: tagTitel(z.ts), mond: z.mond, zeilen: [] }; tage.push(t); }
      t.zeilen.push(this.zeile(z, t.zeilen.length, mitSee, halten(this, 'b:' + z.id, () => this.weg(z.id))));
    });
    return {
      pille: d.beob.length + ' notiert',
      seen: d.seenChips.map((t, i) => ({ text: t, p: i === d.seeWahl, s: this.chip(i === d.seeWahl), k: () => go('Beobachtungen', 'g~' + (i ? d.seen[i - 1].id : 'alle')) })),
      hatListe: zeilen.length > 0, tage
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
    zurueck: s ? (laeuft ? '#/Ruten' : '#/Auswertung/' + s.id) : '#/Logbuch',
    neu: s ? '#/Beobachtung/a~' + s.id : '#/Beobachtung/g~' + neuSee.id,
    seenChips: s ? [] : ['Alle'].concat(seen.map(l => l.short)), seeWahl: s ? 0 : lake ? seen.indexOf(lake) + 1 : 0
  };
}, { auch: ['beobachtungen'] });
