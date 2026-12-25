// 5 · Auswertung über alle Ansitze – 1:1 wie Entwurf AuswertungGesamt (Wunsch 24.12.: Gesamtbild, dazu ein einzelner Ansitz).
// Alle Zahlen kommen aus deinen Einträgen. Der einzelne Ansitz öffnet die bisherige Auswertung (#/Auswertung/<id>).
import V from '../vorlagen/AuswertungGesamt.js';
import mache from '../vorlagen/AuswertungGesamt.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { isNum } from '../core/util.js';
import { dauer, zahl, zurueckZu } from '../ui/app.js';
import { alleSeen, beendeteAnsitze, zahlen, rutenVon } from '../ui/daten.js';
import { bisseAus, fischeAus, faktoren, muster, nachFeld } from '../ui/analyse.js';
import { ansitzTitel } from './Logbuch.js';
import { fischText } from './Main.js';

const anteil = (k, n) => k + ' von ' + n;

class AuswertungGesamt extends mache(DCLogic) {
  seenNamen() { return ['Alle'].concat((this.props.daten || { seen: [] }).seen.map(l => l.short)); }
  werte(st) {
    const d = this.props.daten || { seen: [], liste: [] };
    const lake = st.see ? d.seen[st.see - 1] : null, jahr = new Date().getFullYear();
    const liste = d.liste.filter(x => (!lake || x.s.lakeId === lake.id) && (st.zeit === 1 || new Date(x.s.startTs).getFullYear() === jahr));
    const eintraege = liste.flatMap(x => x.z.eintraege), bisse = bisseAus(eintraege), fische = fischeAus(eintraege);
    const stunden = liste.reduce((s, x) => s + Math.max(0, (x.s.endTs - x.s.startTs) / 3600e3), 0);
    const schwer = fische.map(e => e.weightKg).filter(isNum);
    const schneider = liste.filter(x => !x.z.fische).length;
    // Was am besten lief: über alle Bisse
    const f = faktoren(bisse), m = muster(bisse, f);
    // Beißzeiten: je Stunde, dazu der stärkste 3-Stunden-Block
    const proStunde = Array.from({ length: 24 }, () => 0); bisse.forEach(b => { proStunde[new Date(b.ts).getHours()]++; });
    const block = [0, 3, 6, 9, 12, 15, 18, 21].map(von => ({ von, n: proStunde[von] + proStunde[von + 1] + proStunde[von + 2] })).sort((a, b) => b.n - a.n || a.von - b.von)[0];   // aus denselben Zahlen wie die Balken
    const top = (feld, leer) => {
      const z = nachFeld(fische, feld, '').filter(r => r.name).slice(0, 4);
      return { zeilen: z, leer: z.length ? '' : leer };
    };
    const ansitze = liste.slice().sort((a, b) => b.s.startTs - a.s.startTs);
    return {
      hat: liste.length > 0, leer: !liste.length,
      leerText: (lake ? 'Am ' + lake.short : st.zeit === 1 ? 'Bisher' : 'In dieser Saison') + ' gibt es noch keinen beendeten Ansitz.',
      zahlen: [
        { wert: String(liste.length), text: liste.length === 1 ? 'Ansitz' : 'Ansitze' },
        { wert: String(fische.length), text: fische.length === 1 ? 'Fisch' : 'Fische' },
        { wert: String(bisse.length), text: bisse.length === 1 ? 'Biss' : 'Bisse' },
        { wert: anteil(schneider, liste.length), text: 'Schneider' },
        { wert: stunden >= 1 ? zahl(fische.length / stunden * 24) : '–', text: 'Fische pro 24 h' },
        { wert: schwer.length ? zahl(Math.max(...schwer)) + ' kg' : '–', text: 'schwerster Fisch' }
      ],
      musterTitel: m.titel,
      musterText: bisse.length ? 'aus ' + bisse.length + (bisse.length === 1 ? ' Biss' : ' Bissen') + ' an ' + liste.length + (liste.length === 1 ? ' Ansitz' : ' Ansitzen') : 'Trag Bisse mit Uhrzeit ein, dann zeigt sich hier ein Muster.',
      faktoren: f.map(x => ({ label: x.label, wert: x.wert, anteil: anteil(x.k, x.n) })),
      tendenz: bisse.length && bisse.length < 10 ? 'Erst ' + bisse.length + (bisse.length === 1 ? ' Biss' : ' Bisse') + ' – das ist nur eine Tendenz.' : '',
      zeitenText: !bisse.length ? 'Noch keine Bisszeiten.' : block.n < 2 ? 'Noch zu wenige Bisse für eine klare Beißzeit.' : 'Die meisten Bisse zwischen ' + block.von + ' und ' + (block.von + 3) + ' Uhr (' + anteil(block.n, bisse.length) + ').',
      zeitenAria: 'Bisse je Stunde' + (block.n >= 2 ? ', am meisten zwischen ' + block.von + ' und ' + (block.von + 3) + ' Uhr' : ''),
      stundenN: proStunde,
      listen: [Object.assign({ titel: 'Köder' }, top(e => e.bait, 'Noch keine Köder bei den Fängen eingetragen.')),
               Object.assign({ titel: 'Spots' }, top(e => e.spotName, 'Noch keine Spots bei den Fängen eingetragen.'))],
      ansitze: ansitze.slice(0, 5).map(x => {
        const l = d.seen.find(k => k.id === x.s.lakeId), r = rutenVon(x.s).length;
        return { link: '#/Auswertung/' + x.s.id, titel: ansitzTitel(x.s), info: [l ? l.short : null, dauer(x.s.endTs - x.s.startTs), r + (r === 1 ? ' Rute' : ' Ruten')].filter(Boolean).join(' · '), fische: fischText(x.z) };
      }),
      mehrLink: ansitze.length > 5 ? '#/Logbuch' : null, mehrText: 'Alle ' + ansitze.length + ' Ansitze im Logbuch',
      zurueckLink: zurueckZu('AuswertungGesamt', '#/Main')
    };
  }
}

dcSeite(V, AuswertungGesamt, async () => {
  const seen = await alleSeen(), fertig = await beendeteAnsitze();
  const liste = await Promise.all(fertig.map(async s => ({ s, z: await zahlen(s) })));
  return { seen, liste };
}, { auch: ['auswertunggesamt', 'gesamt'] });
