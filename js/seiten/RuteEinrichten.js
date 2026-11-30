// 3d · Rute einrichten (vor dem Fang) – 1:1 wie Entwurf RuteEinrichten, gleiches Formular wie 4a.
import V from '../vorlagen/RuteEinrichten.js';
import mache from '../vorlagen/RuteEinrichten.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, sessions } from '../core/repo.js';
import { go, toast } from '../ui/app.js';
import { laufenderAnsitz, rutenVon, zahlen } from '../ui/daten.js';
import { halten } from '../ui/halten.js';
import { eingerichtet, rutenEntwurfWeg, ruteEntfernen } from './fangfluss.js';
import { rutenFormular, spotZeile } from './Rute.js';

class RuteEinrichten extends rutenFormular(mache(DCLogic)) {
  get zweck() { return this.props.daten && this.props.daten.fehlbiss ? 'fehlbiss' : 'einrichten'; }
  componentDidMount() { if (!this.props.daten) go('Ansitz'); }
  /** Rute aus dem Ansitz nehmen (nach Halten + Mülleimer). Hat sie schon Bisse, fragt die App nach – die Bisse bleiben in der Auswertung. */
  async ruteWeg() {
    const d = this.props.daten, s = await sessions.get(d.s.id);
    if (!s || rutenVon(s).length <= 1) return toast('Eine Rute muss bleiben.', { fehler: true });
    const n = (await zahlen(s)).eintraege.filter(e => e.rod === 'Rute ' + d.nr && e.type !== 'beobachtung').length;
    if (n && !window.confirm('Rute ' + d.nr + ' entfernen? ' + (n === 1 ? 'Ihr Biss bleibt' : 'Ihre ' + n + ' Bisse bleiben') + ' in der Auswertung.')) return;
    if (await ruteEntfernen(s, d.nr)) { rutenEntwurfWeg(); toast('Rute ' + d.nr + ' entfernt.'); go('Ruten'); }
  }
  extra() {
    const d = this.props.daten; if (!d) return {};
    const { r, e } = this.ruteDaten();
    const zurueck = () => { rutenEntwurfWeg(); go(d.fehlbiss ? 'Ansitz' : 'Ruten'); };
    const hr = halten(this, 'rute', () => this.ruteWeg());
    return Object.assign(this.formular(), {
      hr, entfernenText: hr.muell ? 'Mülleimer antippen' : 'Rute entfernen · 2 Sek. halten',
      kannWeg: !d.fehlbiss && rutenVon(d.s).some(x => x.nr === d.nr) && rutenVon(d.s).length > 1,   // nur Ruten, die es gibt; die letzte bleibt
      chip: (d.lake ? d.lake.short + ' · ' : '') + (eingerichtet(r) || d.nr <= 2 ? 'Vor dem Fang' : 'Neue Rute'),
      istACW: true, istVSA: false,
      spotText: spotZeile(e, r) || 'Noch nicht markiert',
      eingebettet: true, allein: false,
      fertig: async () => {
        if (!(await this.setupSpeichern())) return;
        if (!d.fehlbiss) toast('Rute ' + d.nr + ' gespeichert.');
        go(d.fehlbiss ? 'Ansitz' : 'Ruten');
      },
      zurueck
    });
  }
}

dcSeite(V, RuteEinrichten, async p => {
  const s = await laufenderAnsitz(); if (!s) return null;
  const [n, zweck] = String(p || '1').split('~');
  return { s, lake: await lakes.get(s.lakeId), nr: Number(n) || 1, fehlbiss: zweck === 'fehlbiss' };
});
