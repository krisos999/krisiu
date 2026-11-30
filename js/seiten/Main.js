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

const ROT = '#ff1e1e', AUS = '#3a3a3a';
const iso = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/** Bestes Fenster kurz für das Foto: „11–15 Uhr“, „ganztags“, „abends“. */
export function fensterKurz(f) {
  if (!f) return '';
  if (/^11 bis 15 Uhr/.test(f.zeit)) return '11–15 Uhr';
  if (/^ganztags/.test(f.zeit)) return 'ganztags';
  if (/^je später/.test(f.zeit)) return 'bis in den Abend';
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
  // See für die Sterne auf dem Foto: laufender Ansitz, sonst der letzte, sonst das erste Gewässer mit Lage
  const alle = await lakes.list();
  const seeId = (lauf && lauf.lakeId) || (fertig[0] && fertig[0].lakeId);
  const see = alle.find(l => l.id === seeId && isNum(l.lat)) || alle.find(l => isNum(l.lat)) || null;
  return { lauf, lage, letzter, frage, see, ohneKarte: !lauf && (await ohneStartdatei()) ? 1 : 0 };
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
    this.chanceLaden();
    this.aus = on('data', async () => { this.props.daten = await this.props.neuLaden(); this.forceUpdate(); });
  }
  componentWillUnmount() { clearInterval(this.uhr); if (this.aus) this.aus(); this.weg = true; }
  /** Sterne für heute – im Hintergrund, damit der Start nie aufs Netz wartet. Ohne Wetter bleibt die Zeile weg. */
  async chanceLaden() {
    const see = this.props.daten && this.props.daten.see;
    if (!see) return;
    try {
      const bw = await tagesBewertung(see);
      if (this.weg || !bw || !bw.b) return;
      const n = bw.b.sterne;
      this.chance = { see: see.short, link: '#/PlanTag/' + see.id + '~' + iso(heute0()) + '~tn', sterne: [0, 1, 2, 3, 4].map(i => (i < n ? ROT : AUS)),
        aria: n + ' von 5 Sternen heute', text: TAG_WORT[n] + (bw.fenster ? ' · ' + fensterKurz(bw.fenster) : '') };
      this.forceUpdate();
    } catch (e) { /* kein Netz: Frage ohne Sterne */ }
  }
  renderVals() {
    const d = this.props.daten, jetzt = new Date();
    return {
      datum: datumLang(jetzt) + ' · ' + uhrzeit(jetzt) + ' Uhr',
      krisiu: krisiuZeile(d.lage, d.frage, d.ohneKarte),
      titel: d.lauf ? 'Du bist am Wasser.' : 'Bist du am Wasser?',
      startText: d.lauf ? 'Zum Ansitz' : 'Angeln starten',
      starten: ev => { ev.preventDefault(); if (d.lauf) go('Ansitz'); else ansitzStarten(); },
      chance: this.chance || null
    };
  }
}

dcSeite(M, Main, laden, { auch: ['start'] });
