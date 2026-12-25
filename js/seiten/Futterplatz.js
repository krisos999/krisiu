// Futterplatz-Tagebuch – 1:1 wie Entwurf Futterplatz: wann, wie viel und wo gefüttert wurde (im Ansitz und ohne),
// dazu die Frage, ob Vorfüttern mehr Bisse bringt.
import V from '../vorlagen/Futterplatz.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions } from '../core/repo.js';
import { gaben, summe, seit, bilanz, urteil } from '../core/futter.js';
import { toast, sicher, zahl, zurueckZu } from '../ui/app.js';
import { halten } from '../ui/halten.js';
import { zahlen, alleSeen, laufenderAnsitz } from '../ui/daten.js';
import { fangDatum } from './Faenge.js';

const kg = n => zahl(n).replace(/^(\d+)$/, '$1,0') + ' kg';
const CHIP_AN = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
const CHIP_AUS = CHIP_AN.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const MARKE = "flex: none; padding: 5px 8px; border-radius: 999px; font: 600 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.1em; text-transform: uppercase; white-space: nowrap; ";
const MARKE_VOR = MARKE + 'border: 1px solid #00FF5E; color: #00FF5E', MARKE_ANSITZ = MARKE + 'border: 1px solid #444444; color: #a39f93';
const uhr = ts => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
export const gabeTitel = g => kg(g.kg) + (g.type ? ' ' + g.type : '');
let seeGemerkt = null;   // gewähltes Gewässer, solange die App offen ist

class Futterplatz extends DCLogic {
  see() { const d = this.props.daten; return d.seen.find(l => l.id === seeGemerkt) || d.seen.find(l => l.id === d.start) || d.seen[0]; }
  /** Eine Gabe löschen (2 s halten → Mülleimer antippen): aus dem Gewässer oder aus ihrem Ansitz. */
  async gabeWeg(g) {
    const ok = await sicher(async () => {
      if (g.art === 'vor') { const l = await lakes.get(this.see().id); await lakes.save({ id: l.id, feedings: (l.feedings || []).filter(f => f.id !== g.id) }); }
      else { const s = await sessions.get(g.sid); await sessions.save({ id: s.id, feedings: (s.feedings || []).filter((f, i) => i !== g.idx) }); }
      return true;
    });
    if (!ok) return;
    this.props.daten = await this.props.neuLaden(); this.forceUpdate(); toast(gabeTitel(g) + ' gelöscht.');
  }
  renderVals() {
    const d = this.props.daten, see = this.see(), x = d.je[see.id], liste = x.liste, letzte = liste[0], w = summe(liste);
    const seite = z => ({ wert: z.n ? zahl(z.je) : '–', info: z.n ? 'Bisse je Ansitz · ' + z.n + (z.n === 1 ? ' Ansitz' : ' Ansitze') : 'noch kein Ansitz' });
    return {
      zurueckLink: zurueckZu('Futterplatz', '#/Logbuch'),
      pille: liste.length + (liste.length === 1 ? ' Eintrag' : ' Einträge'),
      zeigSeen: d.seen.length > 1,
      seen: d.seen.map(l => ({ text: l.short, p: l.id === see.id, s: l.id === see.id ? CHIP_AN : CHIP_AUS, k: () => { seeGemerkt = l.id; this.setState({ muell: null, drueckt: null }); } })),
      zuletztGross: letzte ? seit(letzte.ts) : 'Noch nie',
      zuletztInfo: letzte ? [gabeTitel(letzte), letzte.wo].filter(Boolean).join(' · ') : '',
      wocheText: w.n ? 'Letzte 7 Tage: ' + kg(w.kg) + ' in ' + w.n + (w.n === 1 ? ' Gabe' : ' Gaben') : 'Letzte 7 Tage: nichts gefüttert',
      eintragenLink: d.lauf && d.lauf.lakeId === see.id ? '#/Futter' : '#/Futter/' + see.id,   // läuft hier ein Ansitz, gehört das Futter zu ihm
      mit: seite(x.bilanz.mit), ohne: seite(x.bilanz.ohne), urteil: urteil(x.bilanz),
      hatGaben: liste.length > 0,
      gaben: liste.map(g => Object.assign(halten(this, 'g:' + g.key, () => this.gabeWeg(g)), {
        titel: gabeTitel(g), info: [fangDatum(g.ts), uhr(g.ts), g.wo].filter(Boolean).join(' · '),
        marke: g.art === 'vor' ? 'Vorgefüttert' : 'Im Ansitz', markeStil: g.art === 'vor' ? MARKE_VOR : MARKE_ANSITZ })),
      keine: !liste.length, keineText: 'Am ' + see.short + ' ist noch kein Futter eingetragen.'
    };
  }
}

dcSeite(V, Futterplatz, async param => {
  const seen = await alleSeen(); if (!seen.length) return null;
  const ansitze = await sessions.list(), lauf = await laufenderAnsitz(), je = {};
  for (const l of seen) { const liste = gaben(l, ansitze); je[l.id] = { liste, bilanz: await bilanz(l, ansitze, liste, async s => (await zahlen(s)).bisse) }; }
  if (param && seen.some(l => l.id === param)) seeGemerkt = param;
  // ohne Wahl: das Gewässer mit dem laufenden Ansitz, sonst das mit der letzten Gabe
  const neueste = seen.filter(l => je[l.id].liste.length).sort((a, b) => je[b.id].liste[0].ts - je[a.id].liste[0].ts)[0];
  return { seen, je, lauf, start: lauf ? lauf.lakeId : neueste ? neueste.id : seen[0].id };
});
