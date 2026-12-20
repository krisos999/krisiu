// Start („Bist du am Wasser?“) – 1:1 wie Entwurf Main (20.12.: Bissanzeiger-Foto mit Leuchtrand und Tage-Regler, darunter alle Funktionen als Tasten).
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
import { seenFuerStart } from '../ui/seefoto.js';
import { tagesBewertung, heute0, TAG_WORT } from './wetter.js';
import { isNum } from '../core/util.js';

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

export { seenFuerStart };   // Regel liegt in ui/seefoto.js (gleiche Regel für Sterne und Foto)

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
  /** Chancen für heute und die sechs Tage danach – im Hintergrund, damit der Start nie aufs Netz wartet.
   *  Heute zuerst (dann steht der Bissanzeiger schon), die übrigen Tage danach. Ohne Netz bleibt nur Krisius Zeile. */
  async chancenLaden() {
    const see = ((this.props.daten && this.props.daten.seen) || [])[0];
    if (!see) return;
    const tag0 = heute0();
    const einTag = async i => {
      const d = new Date(tag0); d.setDate(d.getDate() + i);   // Kalendertag, auch über die Zeitumstellung
      const tag = d.getTime();
      try { const bw = await tagesBewertung(see, tag); return { tag, n: bw && bw.b ? bw.b.sterne : 0, fenster: bw && bw.b ? bw.fenster : null }; }
      catch (e) { return { tag, n: 0, fenster: null }; }   // kein Netz
    };
    const heute = await einTag(0);
    if (this.weg || !heute.n) return;
    this.see = see; this.tage = [heute]; this.forceUpdate();
    const rest = await Promise.all([1, 2, 3, 4, 5, 6].map(einTag));
    if (this.weg) return;
    this.tage = [heute, ...rest]; this.forceUpdate();
  }
  /** Der Bissanzeiger: Lämpchen = Sterne des gewählten Tages; Regler und Tage darunter wählen den Tag. */
  bissanzeiger() {
    const tage = this.tage || [], see = this.see;
    if (!see || !tage.length) return [];
    const idx = Math.min(this.tagIdx || 0, tage.length - 1), t = tage[idx];
    const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const d = new Date(t.tag), wann = idx === 0 ? 'heute' : WT[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
    const f = t.n >= 4 ? '#22d85f' : t.n === 3 ? '#ffc21e' : t.n >= 1 ? '#ff2a2a' : '#3a3a3a';   // gut · ordentlich · schwach · noch keine Vorhersage
    const led = k => 'width: 12px; height: 12px; border-radius: 50%; background: ' + (k < t.n ? f + '; box-shadow: 0 0 8px 2px ' + f : 'rgba(255,255,255,0.25)');
    const stil = an => "width: 40px; padding: 4px 0 6px; border: 0; background: transparent; font: " + (an ? 700 : 600) + " 11px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: " + (an ? '#00FF5E' : '#a39f93');
    const waehle = i => { this.tagIdx = Math.max(0, Math.min(i, tage.length - 1)); this.forceUpdate(); };
    return [{
      link: '#/PlanTag/' + see.id + '~' + iso(t.tag) + '~tn', chip: see.short + ' · ' + wann, idx,
      rahmen: 'border-radius: 12px; padding: 3px; background: ' + f + (t.n ? '; box-shadow: 0 0 14px 1px ' + f + '99' : ''),
      aria: t.n ? see.short + ' ' + wann + ': ' + t.n + ' von 5 Sternen, ' + TAG_WORT[t.n] + (t.fenster ? ', ' + fensterKurz(t.fenster) : '') : see.short + ' ' + wann + ': noch keine Vorhersage',
      l0: led(0), l1: led(1), l2: led(2), l3: led(3), l4: led(4),
      schieb: ev => waehle(parseInt(ev.target.value, 10) || 0),
      tage: tage.map((x, i) => ({ n: i === 0 ? 'Heute' : WT[new Date(x.tag).getDay()], s: stil(i === idx), k: () => waehle(i) }))
    }];
  }
  renderVals() {
    const d = this.props.daten, jetzt = new Date(), ba = this.bissanzeiger();
    return {
      datum: datumLang(jetzt) + ' · ' + uhrzeit(jetzt) + ' Uhr',
      krisiu: krisiuZeile(d.lage, d.frage, d.ohneKarte),
      titel: d.lauf ? 'Du bist am Wasser.' : 'Bist du am Wasser?',
      startText: d.lauf ? 'Zum Ansitz' : 'Angeln starten',
      starten: ev => { ev.preventDefault(); if (d.lauf) go('Ansitz'); else ansitzStarten(); },
      chancen: ba, ohneWetter: !ba.length
    };
  }
}

dcSeite(M, Main, laden, { auch: ['start'] });
