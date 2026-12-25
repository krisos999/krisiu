// 3e · Gefüttert – 1:1 wie Entwurf Futter. Zwei Wege: im laufenden Ansitz (#/Futter) oder ohne Ansitz für ein Gewässer
// (#/Futter/<Gewässer>, aus dem Futterplatz-Tagebuch) – dann mit Tag und Uhrzeit und den Spots des Gewässers statt der Ruten.
import V from '../vorlagen/Futter.js';
import mache from '../vorlagen/Futter.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { parseLocal } from '../core/util.js';
import { lakes, sessions, spotsOf } from '../core/repo.js';
import { gaben, summe } from '../core/futter.js';
import { go, sicher, toast, zahl, datumKurz } from '../ui/app.js';
import { jetzt, zeitpunkt, laufenderAnsitz, rutenVon } from '../ui/daten.js';
import { eingerichtet } from './fangfluss.js';
import { spotZeile } from './Rute.js';
import { auswahl } from './Fang.js';

const MENGEN = [0.5, 1, 2, 5];
const ARTEN = ['Boilies', 'Partikel', 'Pellets', 'Tigernüsse', 'Method-Mix'];
const kg = n => zahl(n).replace(/^(\d+)$/, '$1,0') + ' kg';
/** „Heute · 17:30“, „Gestern · 08:10“, sonst „Mi 23.12. · 17:30“. */
export function wannText(iso, jetztIso = jetzt()) {
  const tag = iso.slice(0, 10), heute = jetztIso.slice(0, 10), d = parseLocal(iso), g = parseLocal(heute + 'T12:00'); g.setDate(g.getDate() - 1);
  const gestern = g.getFullYear() + '-' + String(g.getMonth() + 1).padStart(2, '0') + '-' + String(g.getDate()).padStart(2, '0');
  return (tag === heute ? 'Heute' : tag === gestern ? 'Gestern' : datumKurz(d)) + ' · ' + iso.slice(11, 16);
}

const Basis = mache(DCLogic);
class Futter extends Basis {
  componentDidMount() { if (!this.props.daten) go('Main'); }
  wahlSpezial(g, i) {
    if (g === 'g0') { this.setState({ menge: MENGEN[i], sel: Object.assign({}, (this.state || {}).sel, { g0: [i] }) }); return true; }
    if (g === 'g1' && i === 5) { const t = (window.prompt('Welches Futter?') || '').trim(); if (!t) return true; this.state = Object.assign({}, this.state || {}, { andere: t }); }
    if (g === 'g2') { this.setState({ fuer: i }); return true; }
    return false;
  }
  extra(st) {
    const d = this.props.daten; if (!d) return {};
    const G = this.gruppen(), m = st.menge === undefined ? 1 : st.menge;
    const setze = v => { const n = Math.max(0.5, Math.min(50, v)); const i = MENGEN.indexOf(n); this.setState({ menge: n, sel: Object.assign({}, st.sel, { g0: i >= 0 ? [i] : [] }) }); };
    const art = () => { const ai = this.aktuell('g1')[0]; return ai === 5 ? (st.andere || 'Andere') : ARTEN[ai] || 'Boilies'; };
    const gemeinsam = (ziele, fuer) => ({
      mengeText: kg(m), weniger: () => setze(m - 0.5), mehr: () => setze(m + 0.5),
      fuer: ziele.map((x, i) => ({ text: x.text, p: i === fuer, s: i === fuer ? G.g2.an[0] : G.g2.aus[0], k: () => this.wahl('g2', i) }))
    });
    if (d.lake) {   // ohne Ansitz: Vorfüttern für ein Gewässer
      const lake = d.lake, ziele = d.spots.map(n => ({ text: n })).concat([{ text: 'Ganzer Platz' }]);
      const fuer = st.fuer === undefined ? ziele.length - 1 : st.fuer, z = ziele[fuer] || ziele[ziele.length - 1], wann = st.wann || jetzt().slice(0, 16), w = summe(d.liste);
      return Object.assign(gemeinsam(ziele, fuer), {
        heimLink: '#/Main', heimText: 'Zur Startseite', laeuft: false, zurueckLink: '#/Futterplatz/' + lake.id,
        zeitText: wannText(wann),
        zeitWaehlen: () => auswahl('datetime-local', { value: wann, max: jetzt().slice(0, 16) }, v => v && this.setState({ wann: v.slice(0, 16) })),
        bisherLabel: 'Am ' + lake.short + ' in den letzten 7 Tagen:', bisher: kg(w.kg), zuletzt: '',
        fuerLabel: 'Wo', fuerText: z.text === 'Ganzer Platz' ? 'Futter für den ganzen Platz' : '',
        speichern: async ev => {
          ev.preventDefault();
          if (parseLocal(wann).getTime() > Date.now() + 10 * 60000) return toast('Der Zeitpunkt liegt in der Zukunft.', { fehler: true });
          const a = art(), f = (lake.feedings || []).concat([{ id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), time: wann, kg: m, type: a, wo: z.text }]);
          if (await sicher(() => lakes.save({ id: lake.id, feedings: f }))) { sessionStorage.setItem('krisiu-toast', kg(m) + ' ' + a + ' gespeichert'); go('Futterplatz', lake.id); }
        }
      });
    }
    const s = d.s, ruten = rutenVon(s).filter(eingerichtet);
    const feed = s.feedings || [], bisher = feed.reduce((x, f) => x + (f.kg || 0), 0);
    const ziele = ruten.map(r => ({ text: 'Rute ' + r.nr, r })).concat([{ text: 'Ganzer Platz' }]);
    const fuer = st.fuer === undefined ? ziele.length - 1 : st.fuer;
    const z = ziele[fuer] || ziele[ziele.length - 1];
    return Object.assign(gemeinsam(ziele, fuer), {
      heimLink: '#/Ansitz', heimText: 'Zurück zum laufenden Ansitz', laeuft: true, zurueckLink: '#/Ansitz',
      zeitText: st.zeit ? st.zeit + ' Uhr' : 'Jetzt · ' + jetzt().slice(11),
      zeitWaehlen: () => auswahl('time', { value: st.zeit || jetzt().slice(11) }, v => v && this.setState({ zeit: v })),
      bisherLabel: 'Bisher in diesem Ansitz:', bisher: kg(bisher), zuletzt: feed.length ? ' · zuletzt ' + String(feed[feed.length - 1].time).slice(11, 16) + ' Uhr' : '',
      fuerLabel: 'Für', fuerText: z.r ? z.text + ' liegt auf ' + (spotZeile(null, z.r) || 'einem Spot ohne Namen') : 'Futter für den ganzen Platz',
      speichern: async ev => {
        ev.preventDefault();
        const a = art(), f = feed.concat([{ time: zeitpunkt(st.zeit), kg: m, type: a, rod: z.text }]);
        if (await sicher(() => sessions.save(Object.assign({}, s, { feedings: f })))) { sessionStorage.setItem('krisiu-toast', kg(m) + ' ' + a + ' gespeichert'); go('Ansitz'); }
      }
    });
  }
}

dcSeite(V, Futter, async param => {
  if (param) {   // ohne Ansitz, für ein Gewässer
    const lake = await lakes.get(param); if (!lake || lake.deletedAt) return null;
    const spots = [...new Set((await spotsOf(lake.id)).map(x => x.name))].sort((a, b) => a.localeCompare(b, 'de'));
    return { lake, spots, liste: gaben(lake, await sessions.list()) };
  }
  const s = await laufenderAnsitz(); return s ? { s } : null;
}, { auch: ['futter'] });
