// 7 · Logbuch – 1:1 wie Entwurf Logbuch.
import V from '../vorlagen/Logbuch.js';
import mache from '../vorlagen/Logbuch.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { entries, sessions } from '../core/repo.js';
import { gaben, seit } from '../core/futter.js';
import { isNum } from '../core/util.js';
import { dauer, toast, sicher } from '../ui/app.js';
import { alleSeen, laufenderAnsitz, beendeteAnsitze, zahlen, rutenVon, ansitzLoeschen } from '../ui/daten.js';
import { halten, OHNE } from '../ui/halten.js';
import { fischText } from './Main.js';

const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const p2 = n => String(n).padStart(2, '0');
const hm = d => p2(d.getHours()) + ':' + p2(d.getMinutes());
export function ansitzTitel(s) {
  const a = new Date(s.startTs), b = new Date(s.endTs || Date.now());
  if (a.toDateString() === b.toDateString()) return `${TAGE[a.getDay()]} ${a.getDate()}.${a.getMonth() + 1}.` + (s.timed ? ` · ${hm(a)}–${s.endTs ? hm(b) : 'jetzt'}` : '');
  return (a.getMonth() === b.getMonth() ? `${a.getDate()}.–${b.getDate()}.${b.getMonth() + 1}.` : `${a.getDate()}.${a.getMonth() + 1}.–${b.getDate()}.${b.getMonth() + 1}.`) + b.getFullYear();
}
export function wetterKurz(w) {
  if (!w) return null;
  const t = [];
  if (isNum(w.tempMaxC)) t.push(w.tempMaxC < 3 ? 'kalt' : w.tempMaxC < 8 ? 'kühl' : w.tempMaxC < 16 ? 'mild' : 'warm');
  if (isNum(w.pressureStartHpa) && isNum(w.pressureEndHpa)) { const d = w.pressureEndHpa - w.pressureStartHpa; t.push('Druck ' + (d <= -1.5 ? 'fallend' : d >= 1.5 ? 'steigend' : 'stabil')); }
  if (isNum(w.precipMm) && w.precipMm >= 0.5) t.push('Regen');
  return t.join(', ') || null;
}

class Logbuch extends mache(DCLogic) {
  /** Ansitz aus der Liste löschen (nach Halten + Mülleimer). Hängen Einträge dran, fragt die App noch einmal. */
  async ansitzWeg(x) {
    const n = x.z.eintraege.length;
    if (n && !window.confirm('Ansitz ' + ansitzTitel(x.s) + ' löschen? ' + (n === 1 ? 'Der eine Eintrag' : 'Alle ' + n + ' Einträge') + ' daraus (Fänge, Bisse, Notizen) ' + (n === 1 ? 'geht' : 'gehen') + ' mit weg.')) return;
    if (await sicher(() => ansitzLoeschen(x.s))) { this.props.daten = await this.props.neuLaden(); this.forceUpdate(); toast('Ansitz gelöscht.'); }
  }
  wahlSpezial(g, i) { if (g === 'g0') { this.setState({ see: i }); return true; } return false; }
  extra(st) {
    const d = this.props.daten, G = this.gruppen();
    const wahl = st.see === undefined ? (d.start ? d.seen.findIndex(l => l.id === d.start) + 1 : 0) : st.see;
    const lake = wahl ? d.seen[wahl - 1] : null;
    const liste = d.liste.filter(x => !lake || x.s.lakeId === lake.id);
    const zuletzt = d.liste.find(x => x.s.endTs);
    return {
      anzahl: liste.length + (liste.length === 1 ? ' Ansitz' : ' Ansitze'),
      beobLink: '#/Beobachtungen/g~' + (lake ? lake.id : 'alle'), beobText: (n => (n ? n + ' notiert' : 'noch keine'))(d.beobN.filter(e => !lake || e.lakeId === lake.id).length),
      futterLink: '#/Futterplatz' + (lake ? '/' + lake.id : ''),
      futterText: (ts => (ts ? 'zuletzt ' + seit(ts) : 'noch nichts eingetragen'))(Math.max(0, ...d.futter.filter(f => !lake || f.id === lake.id).map(f => f.ts || 0))),
      seen: [{ text: 'Alle' }].concat(d.seen.map(l => ({ text: l.short }))).map((c, i) => ({ text: c.text, p: i === wahl, s: i === wahl ? G.g0.an[0] : G.g0.aus[0], k: () => this.wahl('g0', i) })),
      zeigListe: liste.length > 0, leer: !liste.length,
      leerText: lake ? 'Am ' + lake.short + ' hast du noch keinen Ansitz gespeichert.' : 'Noch kein Ansitz gespeichert. Starte einen oder trag einen nach.',
      ansitze: liste.map(x => {
        const s = x.s, l = d.seen.find(k => k.id === s.lakeId), laeuft = s.endTs == null;
        const neu = laeuft ? 'Läuft' : zuletzt && zuletzt.s.id === s.id && Date.now() - s.endTs < 36 * 3600e3 ? 'Neu' : null;
        return Object.assign({ da: true }, laeuft ? OHNE : halten(this, 'a:' + s.id, () => this.ansitzWeg(x)), {
          link: laeuft ? '#/Ansitz' : '#/Auswertung/' + s.id, titel: ansitzTitel(s), neu, rand: neu ? '#00FF5E' : '#2e2e2e',
          info: [l ? l.short : null, dauer((s.endTs || Date.now()) - s.startTs), rutenVon(s).length + (rutenVon(s).length === 1 ? ' Rute' : ' Ruten')].filter(Boolean).join(' · '),
          wetter: wetterKurz(s.weather) ? wetterKurz(s.weather).replace(/^./, c => c.toUpperCase()) : null,   // eigene Zeile, besser lesbar
          fische: fischText(x.z)
        });
      }),
      rekordText: d.rekord ? d.rekord + (d.rekordKarpfen ? ' Karpfen' : d.rekord === 1 ? ' Fisch' : ' Fische') + ' an einem Ansitz' : 'noch keiner',
      jahr: String(new Date().getFullYear()),
      schneiderText: d.schneider + (d.schneider === 1 ? ' Schneider' : ' Schneider')
    };
  }
}

dcSeite(V, Logbuch, async param => {
  const seen = await alleSeen(), lauf = await laufenderAnsitz(), fertig = await beendeteAnsitze();
  const liste = await Promise.all([lauf, ...fertig].filter(Boolean).map(async s => ({ s, z: await zahlen(s) })));
  const fertigZ = liste.filter(x => x.s.endTs);
  const beobN = (await entries.list()).filter(e => e.type === 'beobachtung');
  const alleA = await sessions.list(), futter = seen.map(l => ({ id: l.id, ts: (gaben(l, alleA)[0] || {}).ts || null }));   // letzte Futter-Gabe je Gewässer
  return { seen, liste, beobN, futter, start: param || null, rekord: fertigZ.reduce((m, x) => Math.max(m, x.z.fische), 0), rekordKarpfen: (b => !b || / Karpfen$/.test(fischText(b.z)))(fertigZ.slice().sort((a, b) => b.z.fische - a.z.fische)[0]), schneider: fertigZ.filter(x => !x.z.fische).length };
}, { auch: ['logbuch'] });
