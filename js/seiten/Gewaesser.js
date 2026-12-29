// 0a · „Wo angelst du?“ – erscheint nur, wenn der Standort fehlt oder zu keinem Gewässer passt. 1:1 wie Entwurf.
import V from '../vorlagen/Gewaesser.js';
import mache from '../vorlagen/Gewaesser.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { go, zahl } from '../ui/app.js';
import { getPosition, nearestLake } from '../core/geo.js';
import { jetzt, alleSeen, beendeteAnsitze } from '../ui/daten.js';
import { planFuer } from '../core/plaene.js';
import { ansitzAnlegen } from './gemeinsam.js';

class Gewaesser extends mache(DCLogic) {
  componentDidMount() {
    const seen = this.props.daten.seen;
    getPosition({ timeoutMs: 8000 }).then(pos => {
      const n = nearestLake(pos, seen);
      if (!n) return this.setState({ ort: '' });
      const st = this.state || {};
      this.setState({ see: st.see === undefined ? seen.findIndex(l => l.id === n.lake.id) : st.see,
        ort: 'Am nächsten: ' + n.lake.name + ' (' + (n.distanceM < 1000 ? n.distanceM + ' m' : zahl(n.distanceM / 1000) + ' km') + ')' });
    }).catch(() => this.setState({ ort: 'Ohne Standort – bitte selbst wählen.' }));
  }
  daten(st) {
    // Vorauswahl ohne Standort: das Gewässer, an dem zuletzt geangelt wurde – nicht einfach das erste der Liste.
    const d = this.props.daten, see = st.see === undefined ? d.zuletzt : st.see, l = d.seen[see], p = l ? d.plan[l.id] : null, v = p || (l ? d.vorher[l.id] : null);
    return {
      seen: d.seen.map(x => ({ kurz: x.short, name: x.name })), see: d.zuletzt, ruten: v ? Math.min(4, v) : 2,
      hinweis: st.ort === undefined ? 'Standort wird gesucht …' : st.ort,
      rutenText: p ? 'Dein Plan für heute am ' + l.short + ': ' + p + (p === 1 ? ' Rute' : ' Ruten') + ' mit Spot und Köder.' : v ? 'Wie beim letzten Ansitz am ' + l.short + ': Köder und Spots der Ruten sind schon eingetragen.' : 'Köder und Spot je Rute trägst du gleich am Wasser ein.'
    };
  }
  extra(st, see, ruten) {
    const d = this.props.daten;
    return {
      neu: ev => { if (ev) ev.preventDefault(); go('GewaesserNeu'); },
      losLink: '#/Countdown',
      los: async ev => {
        if (ev) ev.preventDefault();
        if (this.laeuft || !d.seen[see]) return;
        this.laeuft = true;
        try { await ansitzAnlegen(d.seen[see], ruten, false); } finally { this.laeuft = false; }
      }
    };
  }
}
dcSeite(V, Gewaesser, async () => {
  const seen = await alleSeen(), vorher = {};
  if (!seen.length) { go('GewaesserNeu', 'start'); return { seen: [], vorher, plan: {}, zuletzt: 0 }; }
  const fertig = await beendeteAnsitze();
  for (const s of fertig) if (!(s.lakeId in vorher) && Array.isArray(s.rodSetups) && s.rodSetups.length) vorher[s.lakeId] = s.rodSetups.length;
  const zuletzt = Math.max(0, seen.findIndex(l => fertig[0] && l.id === fertig[0].lakeId));
  const plan = {}, heute = jetzt().slice(0, 10);
  for (const l of seen) { const p = await planFuer(l.id, heute); if (p && p.rods.length) plan[l.id] = Math.min(4, p.rods.length); }
  return { seen, vorher, plan, zuletzt };
});
