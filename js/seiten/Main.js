// Start („Bist du am Wasser?“) – 1:1 wie Entwurf Main (20.12.: Bissanzeiger-Foto randlos mit Leuchtrand, Gewässer-Wahl und senkrechtem Tage-Regler, darunter alle Funktionen als Tasten).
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
import { fotoWetter, schnurStil, schnurTakt } from '../ui/fotowetter.js';
import { sunTimes } from '../core/astro.js';
import { tagesBewertung, heute0, TAG_WORT, fensterKurz } from './wetter.js';
import { isNum } from '../core/util.js';

const MERK_SEE = 'krisiu-start-see';   // zuletzt gewähltes Gewässer auf dem Start

const iso = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/** Bestes Fenster kurz für das Foto: „11–15 Uhr“, „ganztags“, „abends“. */
export { fensterKurz };   // steht jetzt in wetter.js, weil auch die Ansitz-Seite das beste Fenster zeigt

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
  const liste = await lakes.list();
  // alle: Gewässer mit Lage (für sie gibt es Wetter) – auf dem Start wählbar, in fester Reihenfolge nach Namen (wie in allen anderen Listen)
  return { lauf, lage, letzter, frage, seen: seenFuerStart(liste, lauf, fertig), alle: liste.filter(l => isNum(l.lat) && isNum(l.lon)).sort((a, b) => a.name.localeCompare(b.name, 'de')), ohneKarte: !lauf && (await ohneStartdatei()) ? 1 : 0 };
}

function krisiuZeile(lage, frage, ohneKarte) {
  // Die Zeile führt immer zu Krisiu – dort steht der Hinweis mit den passenden Knöpfen (Tag ansehen, Keine Zeit, Startdatei).
  if (ohneKarte) return { titel: 'Deine Spots und Tiefen fehlen noch', rest: ' · Startdatei einlesen', link: '#/Assistent' };
  if (frage) return { titel: frage.ansage, rest: ' ' + frage.wo, link: '#/Assistent' };   // Ansage mit Tag und Gewässer, ohne Sterne
  const t = lage.text || '';
  const m = /^(.*?)( · | – )(.*)$/.exec(t);
  if (m) return { titel: m[1], rest: m[2] + m[3], link: '#/Assistent' };   // Trennzeichen bleibt, wie Krisiu es gesagt hat
  return { titel: t, rest: '', link: '#/Assistent' };
}

/** Ist es am Gewässer gerade dunkel (nach der Abend- oder vor der Morgendämmerung)? Dann zeigt das Bild für heute den Nachthimmel. */
export function dunkelAm(see, jetztMs = Date.now()) {
  if (!see || !isNum(see.lat) || !isNum(see.lon)) return false;
  const s = sunTimes(new Date(jetztMs), see.lat, see.lon);
  return !!(s && s.dawn && s.dusk) && (jetztMs < s.dawn || jetztMs > s.dusk);
}

class Main extends DCLogic {
  componentDidMount() {
    this.uhr = setInterval(() => this.forceUpdate(), 20000);
    this.chancenLaden();
    this.aus = on('data', async () => { this.props.daten = await this.props.neuLaden(); this.forceUpdate(); });
  }
  componentWillUnmount() { clearInterval(this.uhr); if (this.aus) this.aus(); this.weg = true; }
  /** Das Gewässer im Blick: beim laufenden Ansitz dessen Gewässer, sonst das zuletzt auf dem Start gewählte (bleibt nach dem Schließen),
   *  sonst nach der Regel (letzter Ansitz, erstes mit Lage). */
  see() {
    const d = this.props.daten || {}, alle = d.alle || [];
    if (this.seeId === undefined && !d.lauf) { try { this.seeId = localStorage.getItem(MERK_SEE) || null; } catch (e) { this.seeId = null; } }
    return alle.find(l => l.id === this.seeId) || (d.seen || [])[0] || alle[0] || null;
  }
  /** Chancen für heute und die sechs Tage danach – im Hintergrund, damit der Start nie aufs Netz wartet.
   *  Heute zuerst (dann steht die Karte schon), die übrigen Tage danach. Je Gewässer einmal; ohne Netz bleibt nur Krisius Zeile. */
  async chancenLaden() {
    const see = this.see();
    if (!see) return;
    this.tageJeSee = this.tageJeSee || {};
    if (this.tageJeSee[see.id]) return;
    this.tageJeSee[see.id] = [];
    const tag0 = heute0();
    const einTag = async i => {
      const d = new Date(tag0); d.setDate(d.getDate() + i);   // Kalendertag, auch über die Zeitumstellung
      const tag = d.getTime();
      try { const bw = await tagesBewertung(see, tag); return { tag, n: bw && bw.b ? bw.b.sterne : 0, fenster: bw && bw.b ? bw.fenster : null, std: bw ? bw.hours : [] }; }   // std: die Stunden des Tages für „Wetter im Bild“
      catch (e) { return { tag, n: 0, fenster: null }; }   // kein Netz
    };
    const heute = await einTag(0);
    if (this.weg) return;
    if (!heute.n) { delete this.tageJeSee[see.id]; this.forceUpdate(); return; }
    this.tageJeSee[see.id] = [heute]; this.forceUpdate();
    const rest = await Promise.all([1, 2, 3, 4, 5, 6].map(einTag));
    if (this.weg) return;
    this.tageJeSee[see.id] = [heute, ...rest]; this.forceUpdate();
  }
  /** Die Foto-Karte: Rand und Lampen = Sterne des gewählten Tages; senkrechter Regler und Tage wählen den Tag, die Schilder oben das Gewässer. */
  bissanzeiger() {
    const see = this.see(), alle = (this.props.daten && this.props.daten.alle) || [];
    const tage = (see && this.tageJeSee && this.tageJeSee[see.id]) || [];
    if (!see || !tage.length) {
      // Anderes Gewässer gewählt, Wetter noch unterwegs oder nicht zu haben: Karte bleibt stehen, Lampen aus
      if (!see || !this.seeId || !Object.values(this.tageJeSee || {}).some(t => t.length)) return [];
    }
    const idx = Math.min(this.tagIdx || 0, Math.max(tage.length - 1, 0)), t = tage[idx] || { tag: heute0(), n: 0, fenster: null };
    const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const d = new Date(t.tag), wann = idx === 0 ? 'heute' : WT[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
    const f = t.n >= 4 ? '#22d85f' : t.n === 3 ? '#ffc21e' : t.n >= 1 ? '#ff2a2a' : '#3a3a3a';   // gut · ordentlich · schwach · noch keine Vorhersage
    const tagStil = an => "flex: 1; min-height: 0; padding: 0 6px 0 12px; border: 0; background: transparent; text-align: right; font: " + (an ? 700 : 600) + " 12px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; color: " + (an ? (t.n ? f : '#ffffff') : 'rgba(255,255,255,0.78)');
    const punktStil = m => 'display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; vertical-align: 1px; box-shadow: 0 0 0 1px rgba(0,0,0,0.5); background: ' + (m >= 4 ? '#22d85f' : m === 3 ? '#ffc21e' : m >= 1 ? '#ff2a2a' : 'transparent');   // Farbpunkt je Tag (25.12.)
    const seeStil = an => "min-height: 32px; padding: 0 11px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.8); background: " + (an ? '#ffffff' : 'rgba(0,0,0,0.4)') + "; font: 700 13px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.14em; text-transform: uppercase; color: " + (an ? '#111111' : '#ffffff');
    const waehle = i => { this.tagIdx = Math.max(0, Math.min(i, Math.max(tage.length - 1, 0))); this.forceUpdate(); };
    return [{
      link: '#/PlanTag/' + see.id + '~' + iso(t.tag) + '~tn', tag: wann, stern: t.n ? '★★★★★' : '', sternStil: 'display: block; width: max-content; margin-top: 7px; font-size: 17px; letter-spacing: 0.12em; text-shadow: none; color: transparent; -webkit-background-clip: text; background-clip: text; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.8)); background-image: linear-gradient(90deg, ' + f + ' ' + t.n * 20 + '%, rgba(255,255,255,0.32) 0)', idx,   // fünf Sterne unter dem Tag, gefüllt bis zur Zahl
      reglerStil: 'writing-mode: vertical-lr; direction: ltr; width: 34px; height: auto; margin: 4px 0; --punkt: ' + (t.n ? f : '#bdbdbd'),   // nur der Punkt, in der Ampel-Farbe
      glow: 'position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 0 4px ' + f + (t.n ? ', inset 0 0 26px 4px ' + f + 'aa' : ''),
      aria: t.n ? see.short + ' ' + wann + ': ' + t.n + ' von 5 Sternen, ' + TAG_WORT[t.n] + (t.fenster ? ', ' + fensterKurz(t.fenster) : '') : see.short + ' ' + wann + ': noch keine Vorhersage',
      fw: fotoWetter(t.std, t.tag, Date.now(), idx === 0 && dunkelAm(see)), schnur: schnurTakt(t.n), schnurStil: schnurStil(Math.min(390, document.documentElement.clientWidth || 390)),   // Wetter im Bild · Schnur läuft (an guten Tagen öfter)
      n: t.n, rot: t.n >= 1 && t.n <= 2, gelb: t.n === 3, gruen: t.n >= 4,   // zwei Augen in den Ohren leuchten in der Ampel-Farbe: je Farbe ein Bild
      seen: (alle.length ? alle : [see]).map(l => ({ n: l.short, p: l.id === see.id ? 'true' : 'false', s: seeStil(l.id === see.id), k: () => { this.seeId = l.id; try { localStorage.setItem(MERK_SEE, l.id); } catch (e) { /* ohne Speicher gilt die Wahl bis zum Schließen */ } this.forceUpdate(); this.chancenLaden(); } })),
      schieb: ev => waehle(parseInt(ev.target.value, 10) || 0),
      tage: (tage.length ? tage : [t]).map((x, i) => ({ n: i === 0 ? 'Heute' : WT[new Date(x.tag).getDay()], s: tagStil(i === idx), punkt: punktStil(x.n), k: () => waehle(i) }))
    }];
  }
  renderVals() {
    const d = this.props.daten, jetzt = new Date(), ba = this.bissanzeiger();
    return {
      datum: datumLang(jetzt) + ' · ' + uhrzeit(jetzt) + ' Uhr',
      krisiu: krisiuZeile(d.lage, d.frage, d.ohneKarte),
      titel: 'Start',
      startText: d.lauf ? 'Zum Ansitz' : 'Angeln starten',
      starten: ev => { ev.preventDefault(); if (d.lauf) go('Ansitz'); else ansitzStarten(); },
      chancen: ba, ohneWetter: !ba.length
    };
  }
}

dcSeite(M, Main, laden, { auch: ['start'] });
