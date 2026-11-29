// 5e · Krisiu lernt dich – 1:1 wie Entwurf, mit deinen echten Ansitzen (je See getrennt).
// Krisiu vergleicht seine Tages-Sterne mit deinen Bissen je Stunde und zeigt offen, was er daraus gelernt hat.
// Ohne Beispiel-Daten: Der Schalter „Echt/Beispiel“ gibt es nur im Entwurf.
import V from '../vorlagen/KrisiuLernt.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { go } from '../ui/app.js';
import { alleSeen, laufenderAnsitz, beendeteAnsitze } from '../ui/daten.js';
import { sag } from '../core/krisiu-texte.js';
import { lernStand, heuteFuerDich } from '../ui/lernstand.js';
import { AB_PERSOENLICH, SICHER, MIN_STUNDEN } from '../ui/lernen.js';
import { tagesBewertung } from './wetter.js';
import { zeitraumKurz } from './Auswertung.js';

const CHIP_AN = "height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; cursor: pointer; white-space: nowrap";
const CHIP_AUS = "height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; cursor: pointer; white-space: nowrap";
const URTEIL = { passt: ['passt', '#00FF5E'], knapp: ['knapp', '#ffd21e'], daneben: ['daneben', '#ff8a8a'], kurz: ['zu kurz', '#a39f93'], ohneWetter: ['Wetter fehlt', '#a39f93'] };
const STUFE = { zuWenig: ['zu wenig Daten', '#a39f93'], bestaetigt: ['wie gedacht', '#cfcabb'], tendenz: ['Tendenz', '#ffd21e'], deutlich: ['deutlich', '#00FF5E'] };
const pill = farbe => "padding: 5px 10px; border-radius: 999px; border: 1px solid " + farbe + "; color: " + farbe + "; font: 600 14px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap";
const stern = (n, voll) => [1, 2, 3, 4, 5].map(i => (i <= n ? voll : '#2e2e2e'));
const de = x => String(x).replace('.', ',');
const halb = x => { const r = Math.round(x * 2) / 2, a = Math.abs(r); const t = r === 0 ? '±0' : (r > 0 ? '+' : '−') + (a === 0.5 ? '½' : a % 1 ? Math.floor(a) + '½' : String(a)); return t + ' ★'; };
const pos = x => Math.max(0, Math.min(100, 50 + (x / 1.5) * 50));
const punkt = (x, farbe) => 'position: absolute; top: 3px; left: calc(' + pos(x).toFixed(1) + '% - 6px); width: 12px; height: 12px; border-radius: 50%; box-sizing: border-box; background: ' + farbe + '; border: 2px solid #0c0c0c';
const dauerText = h => (h < 1 ? Math.max(1, Math.round(h * 60)) + ' Min.' : de(Math.round(h * 10) / 10) + ' h');
const mehrzahl = (n, eins, viele) => n + ' ' + (n === 1 ? eins : viele);
function ergebnis(x) {
  if (x.fische > 0) return mehrzahl(x.fische, 'Fisch', 'Fische') + ' in ' + dauerText(x.h);
  if (x.bisse > 0) return mehrzahl(x.bisse, 'Biss', 'Bisse') + ', kein Fisch, ' + dauerText(x.h);
  return 'Schneider in ' + dauerText(x.h);
}

/** Krisius Satz: was er am See gelernt hat (gleiche Fassung je See und Lernstand). */
export function krisiuSatz(stand) {
  const see = stand.lake.short || stand.lake.name, anlass = 'lernen:' + stand.lake.id + ':' + stand.n;
  if (!stand.alle) return sag('lernen.leer', { see }, anlass);
  if (stand.n < AB_PERSOENLICH) return sag('lernen.zuschauen', { see }, anlass);
  const stark = stand.gelernt.filter(g => g.stufe === 'tendenz' || g.stufe === 'deutlich').sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
  if (stark) return sag(stark.delta > 0 ? 'lernen.besser' : 'lernen.schlechter', { see, lage: stark.lage, bei: stark.lage }, anlass + ':' + stark.key);
  return sag(stand.n >= SICHER ? 'lernen.kennen' : 'lernen.lernen', { see }, anlass);
}

async function laden(param) {
  const [id, herkunft, sid] = String(param || '').split('~');
  const seen = await alleSeen();
  if (!seen.length) return { seen, lake: null, stand: null, herkunft, sid };
  let lake = seen.find(l => l.id === id) || null;
  if (!lake) { const s = (await laufenderAnsitz()) || (await beendeteAnsitze())[0]; lake = (s && seen.find(l => l.id === s.lakeId)) || seen[0]; }
  return { seen, lake, stand: await lernStand(lake), herkunft: herkunft || '', sid: sid || '' };
}

class KrisiuLernt extends DCLogic {
  componentDidMount() {
    const { stand } = this.props.daten || {};
    if (stand && stand.n >= AB_PERSOENLICH) tagesBewertung(stand.lake).then(bw => this.setState({ bw })).catch(() => {});
  }
  renderVals() {
    const d = this.props.daten || {}, st = this.state || {}, { lake, stand } = d;
    const rest = (d.herkunft ? '~' + d.herkunft : '') + (d.sid ? '~' + d.sid : '');
    const zurueck = d.herkunft === 'c' && lake ? '#/ChancenHeute/' + lake.id : '#/Auswertung' + (d.sid ? '/' + d.sid : '');
    const basis = {
      zurueck, zurueckText: d.herkunft === 'c' ? 'Chancen heute' : 'Auswertung',
      seen: (d.seen || []).map(l => ({ name: l.short || l.name, p: !!lake && l.id === lake.id, s: lake && l.id === lake.id ? CHIP_AN : CHIP_AUS, k: () => (lake && l.id === lake.id ? null : go('KrisiuLernt', l.id + rest)) })),
      mitBeispiel: false, istBsp: false
    };
    if (!stand) {
      return Object.assign(basis, { standTitel: 'Noch kein Gewässer', standText: 'Leg zuerst ein Gewässer an.', standRand: '#a39f93', standAria: '0 von 10 Ansitzen',
        segmente: Array.from({ length: 10 }, () => ({ s: 'height: 10px; border-radius: 3px; background: #2e2e2e' })), krisiu: '', hatRueck: false, rueck: [], hatMerkmale: false, merkmale: [], merkmaleLeer: true,
        merkmaleLeerText: 'Ohne Gewässer gibt es noch nichts zu lernen.', hatHeute: false });
    }
    const see = lake.short || lake.name, n = stand.n, alle = stand.alle, lernt = n >= AB_PERSOENLICH, voll = n >= SICHER;
    const zuKurz = stand.liste.filter(x => x.h < MIN_STUNDEN).length, ohneWetter = stand.liste.filter(x => x.h >= MIN_STUNDEN && !x.wetter).length;
    const standTitel = !alle ? 'Noch nichts gelernt' : !lernt ? 'Ich schaue erst zu' : !voll ? 'Ich lerne dich kennen' : 'Ich kenne dich';
    const extra = [zuKurz ? zuKurz + ' zu kurz' : null, ohneWetter ? ohneWetter + ' ohne Wetter' : null].filter(Boolean).join(', ');
    const standText = !alle ? 'Noch kein Ansitz am ' + see + '. Ab drei Ansitzen rechnet Krisiu für dich mit, ab zehn ist es belastbar.'
      : (n === 1 ? '1 Ansitz zählt' : n + ' Ansitze zählen') + (extra ? ' (' + extra + ')' : '') + '. '
        + (lernt ? (voll ? 'Belastbar – Krisiu lernt trotzdem weiter.' : 'Krisiu rechnet für dich mit, ab zehn ist es belastbar.') : 'Ab drei rechnet Krisiu für dich mit, ab zehn ist es belastbar.');
    // Rückblick: neueste zuerst
    const rueckAlle = stand.rueck.slice().reverse();
    const rueck = rueckAlle.slice(0, 12).map(r => {
      const x = r.x, u = URTEIL[r.allg], pu = r.pers ? URTEIL[r.pers.urteil] : null, wann = zeitraumKurz(x.s);
      return { wann, sterne: x.wetter ? stern(x.sterne, '#ff1e1e') : stern(0, '#ff1e1e'), ergebnis: ergebnis(x), urteil: u[0], badge: pill(u[1]),
        mitPers: !!r.pers, pers: r.pers ? 'Mit dem Gelernten: ' + mehrzahl(r.pers.sterne, 'Stern', 'Sterne') + ' – ' + pu[0] : '',
        aria: wann + ': ' + (x.wetter ? 'Krisiu ' + x.sterne + ' Sterne, ' : '') + ergebnis(x) + ', ' + u[0] };
    });
    const bewertet = stand.rueck.filter(r => r.allg !== 'kurz' && r.allg !== 'ohneWetter');
    const zaehl = (k, f) => bewertet.filter(r => f(r) === k).length;
    const teile = f => ['passt', 'knapp', 'daneben'].filter(k => zaehl(k, f)).map(k => zaehl(k, f) + ' ' + k).join(', ');
    const mitPers = bewertet.some(r => r.pers);
    const rueckText = bewertet.length ? bewertet.length + ' bewertet: ' + teile(r => r.allg) + '.' + (mitPers ? ' Mit dem Gelernten (ohne den Ansitz selbst gerechnet): ' + teile(r => (r.pers ? r.pers.urteil : r.allg)) + '.' : '')
      : 'Noch kein Ansitz lang genug zum Bewerten (mindestens drei Stunden).';
    // Was bei dir zählt
    const sortiert = stand.gelernt.slice().sort((a, b) => ((a.stufe === 'zuWenig') - (b.stufe === 'zuWenig')) || (Math.abs(b.delta) - Math.abs(a.delta)) || (b.stunden - a.stunden));
    const merkmale = sortiert.map(m => {
      const stf = STUFE[m.stufe], offen = m.stufe === 'zuWenig';
      const f = offen ? '#a39f93' : m.delta > 0.05 ? '#00FF5E' : m.delta < -0.05 ? '#ff8a8a' : '#ece8dc';
      const a = pos(m.basis), b = pos(m.bei);
      return { name: m.name, stufe: stf[0], stufeS: pill(stf[1]), allgText: halb(m.basis), beiText: offen ? 'noch offen' : halb(m.bei), beiFarbe: f,
        allgS: punkt(m.basis, '#6e6a60'), beiS: offen ? 'display: none' : punkt(m.bei, f),
        linieS: offen ? 'display: none' : 'position: absolute; top: 8px; height: 2px; background: ' + f + '; left: ' + Math.min(a, b).toFixed(1) + '%; width: ' + Math.abs(b - a).toFixed(1) + '%',
        belege: mehrzahl(m.ansitze, 'Ansitz', 'Ansitze') + ', ' + de(Math.round(m.stunden * 10) / 10) + ' Stunden mit dieser Wetterlage',
        aria: m.name + ': allgemein ' + halb(m.basis) + ', bei dir ' + (offen ? 'noch offen' : halb(m.bei)) + ', ' + stf[0] };
    });
    // Heute (ab drei Ansitzen)
    const h = lernt && st.bw ? heuteFuerDich(stand, st.bw) : null;
    const heuteText = !h ? '' : h.grund ? 'Heute ' + h.grund.lage + ': bei dir am ' + see + ' ' + (h.grund.delta > 0 ? 'besser' : 'zäher') + ' als gedacht.'
      : h.gleich ? 'Heute passt Krisius Faustregel auch für dich.' : 'Für dich etwas anders als allgemein – aus mehreren kleinen Unterschieden.';
    return Object.assign(basis, {
      standTitel, standText, standRand: lernt ? '#00FF5E' : '#a39f93', standAria: Math.min(n, 10) + ' von 10 Ansitzen',
      segmente: Array.from({ length: 10 }, (_, i) => ({ s: 'height: 10px; border-radius: 3px; background: ' + (i < Math.min(n, 10) ? (i < 2 ? '#a39f93' : '#00FF5E') : '#2e2e2e') })),
      krisiu: krisiuSatz(stand),
      hatRueck: rueck.length > 0, rueck, rueckText,
      hatMerkmale: merkmale.length > 0, merkmale, merkmaleLeer: merkmale.length === 0,
      merkmaleLeerText: alle ? 'Noch keine Wetterlage mit genug Daten – es fehlt ein Ansitz mit mindestens drei Stunden und Wetter vom DWD.' : 'Noch keine Wetterlage gesehen. Nach deinem ersten Ansitz am ' + see + ' steht hier, was bei dir zählt.',
      hatHeute: !!h, heuteId: lake.id, heuteSee: see, heuteAllg: h ? stern(h.allg, '#ff1e1e') : [], heutePers: h ? stern(h.pers, '#00FF5E') : [], heuteText,
      heuteAria: h ? 'Heute: Krisiu allgemein ' + h.allg + ' Sterne, für dich ' + h.pers + ' Sterne. Zu Chancen heute' : ''
    });
  }
}
dcSeite(V, KrisiuLernt, laden, { auch: ['lernen'] });
