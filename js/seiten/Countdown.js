// 1→2 · Countdown: nach „Angeln starten“ zählt die App 3 – 2 – 1, dann öffnet sich der Ansitz. 1:1 wie Entwurf.
import V from '../vorlagen/Countdown.js';
import mache from '../vorlagen/Countdown.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes } from '../core/repo.js';
import { laufenderAnsitz } from '../ui/daten.js';

class Countdown extends mache(DCLogic) {
  fertig() { clearInterval(this._i); location.replace('#/Ansitz'); }   // ersetzen: „Zurück“ landet nicht wieder in der Zählung
  extra() {
    const d = this.props.daten;
    return { see: d.lake ? d.lake.name : 'Ansitz', planText: d.planText || '', ueberspringen: ev => { if (ev) ev.preventDefault(); this.fertig(); } };
  }
}
dcSeite(V, Countdown, async () => {
  const s = await laufenderAnsitz(); if (!s) return null;
  let planText = ''; try { planText = sessionStorage.getItem('krisiu-plan') || ''; sessionStorage.removeItem('krisiu-plan'); } catch (e) { /* ohne */ }
  return { s, lake: await lakes.get(s.lakeId), planText };
});
