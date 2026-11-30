// Start („Bist du am Wasser?“) – 1:1 wie Entwurf Main (Layout A2: Foto oben, Sterne und Frage darauf, darunter nur die Knöpfe).
import M from '../vorlagen/Main.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { on } from '../core/bus.js';
import { lakes } from '../core/repo.js';
import { ohneStartdatei } from '../core/seen.js';
import { go, uhrzeit, datumLang } from '../ui/app.js';
import { laufenderAnsitz, beendeteAnsitze, zahlen, krisiuLage } from '../ui/daten.js';
import { krisiuFrage } from '../ui/planen.js';
import { ansitzStarten } from './gemeinsam.js';
import { istKarpfen } from '../ui/analyse.js';
import { tagesBewertung, heute0, TAG_WORT } from './wetter.js';
import { isNum } from '../core/util.js';

const ROT = '#ff1e1e', AUS = 'rgba(236,232,220,0.3)';   // leere Sterne hell durchscheinend – auf dem Foto sichtbar
const iso = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/** Bestes Fenster kurz für das Foto: „11–15 Uhr“, „ganztags“, „abends“. */
export function fensterKurz(f) {
  if (!f) return '';
  if (/^11 bis 15 Uhr/.test(f.zeit)) return '11–15 Uhr';
  if (/^ganztags/.test(f.zeit)) return 'ganztags';
  if (/^je später/.test(f.zeit)) return 'abends';
  return f.zeit;
}

/** „14 Karpfen“ – die App ist eine Karpfen-App; andere Arten nur, wenn sie eingetragen sind. */
export function fischText(z) {
  const n = z.fische, arten = z.eintraege.filter(e => e.type === 'fang').map(e => e.species);
  if (arten.every(istKarpfen)) return n + ' Karpfen';
  return n + (n === 1 ? ' Fisch' : ' Fische');
}
function zeitraum(s) {
  const a = new Date(s.startTs), b = s.endTs ? new Date(s.endTs) : a;
  const j = b.getFullYear();
  if (a.toDateString() === b.toDateString()) return `${a.getDate()}.${a.getMonth() + 1}.${j}`;
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}.–${b.getDate()}.${b.getMonth() + 1}.${j}`;
  return `${a.getDate()}.${a.getMonth() + 1}.–${b.getDate()}.${b.getMonth() + 1}.${j}`;
}

/** Gewässer für den Start: wo zuletzt geangelt wurde (neueste zuerst), aufgefüllt mit weiteren Gewässern mit Lage. Start zeigt 1. */
export function seenFuerStart(alle, lauf, fertig, anzahl = 1) {
  const mitLage = alle.filter(l => isNum(l.lat)), ids = [];
  for (const s of [lauf, ...fertig]) if (s && s.lakeId && !ids.includes(s.lakeId) && mitLage.some(l => l.id === s.lakeId)) ids.push(s.lakeId);
  for (const l of mitLage) if (!ids.includes(l.id)) ids.push(l.id);
  return ids.slice(0, anzahl).map(id => mitLage.find(l => l.id === id));
}

async function laden() {
  const [lauf, lage, fertig] = await Promise.all([laufenderAnsitz(), krisiuLage(), beendeteAnsitze()]);
  let letzter = null;
  if (fertig[0]) {
    const s = fertig[0], lk = await lakes.get(s.lakeId), z = await zahlen(s);
    letzter = { id: s.id, text: (lk ? lk.short : '') + ' · ' + zeitraum(s), fische: fischText(z) };
  }
  const frage = lauf ? null : await krisiuFrage().catch(() => null);
  // Karten, Spots und Tiefen sind privat (Startdatei). Fehlen sie noch, sagt Krisiu das zuerst.
  // Luftbild und Ufer sind eingebaut; die eigenen Spots, Tiefen und Kanten kommen aus der Startdatei.
  // Sterne auf dem Foto: nur das Gewässer des letzten Ansitzes (laufender zuerst); ohne Ansitz das erste mit Lage
  return { lauf, lage, letzter, frage, seen: seenFuerStart(await lakes.list(), lauf, fertig), ohneKarte: !lauf && (await ohneStartdatei()) ? 1 : 0 };
}

function krisiuZeile(lage, frage, ohneKarte) {
  // Die Zeile führt immer zu Krisiu – dort steht der Hinweis mit den passenden Knöpfen (Tag ansehen, Keine Zeit, Startdatei).
  if (ohneKarte) return { titel: 'Deine Spots und Tiefen fehlen noch', rest: ' · Startdatei einlesen', link: '#/Assistent' };
  if (frage) return { titel: 'Wann gehen wir angeln?', rest: frage.kurz ? ' · ' + frage.kurz : '', link: '#/Assistent' };
  const t = lage.text || '';
  const m = /^(.*?)( · | – )(.*)$/.exec(t);
  if (m) return { titel: m[1], rest: m[2] + m[3], link: '#/Assistent' };   // Trennzeichen bleibt, wie Krisiu es gesagt hat
  return { titel: t, rest: '', link: '#/Assistent' };
}

class Main extends DCLogic {
  componentDidMount() {
    this.uhr = setInterval(() => this.forceUpdate(), 20000);
    this.chancenLaden();
    this.aus = on('data', async () => { this.props.daten = await this.props.neuLaden(); this.forceUpdate(); });
  }
  componentWillUnmount() { clearInterval(this.uhr); if (this.aus) this.aus(); this.weg = true; }
  /** Sterne für heute (Tag, an dem die App geöffnet ist) – im Hintergrund, damit der Start nie aufs Netz wartet.
   *  Gewässer ohne Wetter fallen weg; ohne Netz bleibt nur die Frage. */
  async chancenLaden() {
    const seen = (this.props.daten && this.props.daten.seen) || [];
    const tag = heute0();
    const liste = await Promise.all(seen.map(async see => {
      try {
        const bw = await tagesBewertung(see, tag);
        if (!bw || !bw.b) return null;
        const n = bw.b.sterne;
        return { see: see.short, link: '#/PlanTag/' + see.id + '~' + iso(tag) + '~tn', sterne: [0, 1, 2, 3, 4].map(i => (i < n ? ROT : AUS)),
          aria: see.short + ' heute: ' + n + ' von 5 Sternen, ' + TAG_WORT[n] + (bw.fenster ? ', ' + fensterKurz(bw.fenster) : '') };   // nur Sterne sichtbar (Wunsch 30.11.)
      } catch (e) { return null; }   // kein Netz
    }));
    if (this.weg) return;
    this.chancen = liste.filter(Boolean);
    this.forceUpdate();
  }
  renderVals() {
    const d = this.props.daten, jetzt = new Date();
    return {
      datum: datumLang(jetzt) + ' · ' + uhrzeit(jetzt) + ' Uhr',
      krisiu: krisiuZeile(d.lage, d.frage, d.ohneKarte),
      titel: d.lauf ? 'Du bist am Wasser.' : 'Bist du am Wasser?',
      startText: d.lauf ? 'Zum Ansitz' : 'Angeln starten',
      starten: ev => { ev.preventDefault(); if (d.lauf) go('Ansitz'); else ansitzStarten(); },
      chancen: this.chancen || []
    };
  }
}

dcSeite(M, Main, laden, { auch: ['start'] });
