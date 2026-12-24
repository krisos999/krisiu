// 4f · Maps – 1:1 wie Entwurf. Nur noch die 3D-Karten: je Gewässer eine Karte mit „3D-Karte öffnen“ (dazu „Boot live“ auf Android) oder „Kartenpaket einlesen“.
// Die 3D-Daten kommen aus dem privaten Kartenpaket (js/core/karte3d.js), nie aus dem Repo.
import V from '../vorlagen/KantenFinder.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { alleSeen } from '../ui/daten.js';
import { hat3d, info3d, adresse3d } from '../core/karte3d.js';
import { bootMoeglich, bootLink, plaetzeFuerBoot, wegFuerBoot } from '../core/bootlive.js';
import { zurueckZu, toast } from '../ui/app.js';
import { dateiEinlesen } from './Mehr.js';

const KNOPF = (an) => "display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid " + (an ? '#00FF5E; background: #00FF5E; color: #000000; font: 700' : '#444444; background: #141414; color: #ece8dc; font: 600') + " 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer";
const CHIP = (an) => "padding: 6px 10px; border-radius: 999px; border: 1px solid " + (an ? '#00FF5E; color: #00FF5E' : '#444444; color: #a39f93') + "; font: 700 13px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap";

class Maps extends DCLogic {
  async neu() { this.props.daten = await this.props.neuLaden(); this.forceUpdate(); }
  renderVals() {
    const d = this.props.daten || { karten: [] };
    return {
      zurueckLink: zurueckZu('KantenFinder', '#/Main'),
      karten: d.karten.map(k => ({
        kurz: k.lake.short, name: k.lake.name.replace(new RegExp('^' + k.lake.short + '\\s+', 'i'), ''), info: k.da ? k.info : '',
        rand: k.da ? '#00FF5E' : '#2e2e2e', wuerfel: k.da ? '#00FF5E' : '#a39f93',
        chip: k.da ? 'Auf dem Handy' : 'Fehlt noch', chipStil: CHIP(k.da),
        knopf: k.da ? '3D-Karte öffnen' : 'Kartenpaket einlesen', knopfStil: KNOPF(k.da),
        boot: k.da && bootMoeglich(), bootLink: bootLink(k.lake.short, k.plaetze, k.weg), bootStil: KNOPF(false) + '; text-decoration: none',
        tipp: () => { if (k.da) location.href = adresse3d(k.lake.short); else dateiEinlesen(t => { toast(t, { ms: 5000 }); this.neu(); }); }
      }))
    };
  }
}

dcSeite(V, Maps, async param => {
  // KrisiuBoot ließ sich nicht öffnen: einmal sagen, dann ist die Adresse wieder sauber
  if (param === 'bootfehlt') { history.replaceState(null, '', '#/KantenFinder'); setTimeout(() => toast('KrisiuBoot lässt sich nicht öffnen. Installiere zuerst KrisiuBoot ab Version 1.2.', { fehler: true, ms: 7000 }), 300); }
  const seen = await alleSeen();
  const karten = [];
  for (const lake of seen) { const da = await hat3d(lake.short); karten.push({ lake, da, info: da ? await info3d(lake.short) : '', plaetze: da && bootMoeglich() ? await plaetzeFuerBoot(lake).catch(() => []) : [], weg: da && bootMoeglich() ? await wegFuerBoot(lake).catch(() => []) : [] }); }
  return { karten };
}, { auch: ['kantenfinder', 'Maps'] });
