// 5 · Auswertung eines Ansitzes – 1:1 wie Entwurf Auswertung.
import V from '../vorlagen/Auswertung.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { HOUR } from '../core/util.js';
import { go, toast, sicher, zurueckZu } from '../ui/app.js';
import { halten } from '../ui/halten.js';
import { stundenFuer, ansitzLoeschen } from '../ui/daten.js';
import { faktoren, muster } from '../ui/analyse.js';
import { ladeAnsitz } from '../ui/auswertung.js';
import { verlaufSvg, fenster } from './verlauf.js';
import { mapOf } from '../core/repo.js';
import { rutenLagen, rutenKarteHtml } from './rutenkarte.js';

const p2 = n => String(n).padStart(2, '0');
const tagUhr = ms => { const d = new Date(ms); return `${d.getDate()}.${d.getMonth() + 1}. ${d.getHours()}:${p2(d.getMinutes())}`; };
export function zeitraumKurz(s) {
  const a = new Date(s.startTs), b = new Date(s.endTs || Date.now());
  if (a.toDateString() === b.toDateString()) return `${a.getDate()}.${a.getMonth() + 1}.`;
  return a.getMonth() === b.getMonth() ? `${a.getDate()}.–${b.getDate()}.${b.getMonth() + 1}.` : `${a.getDate()}.${a.getMonth() + 1}.–${b.getDate()}.${b.getMonth() + 1}.`;
}

class Auswertung extends DCLogic {
  componentDidMount() {
    const a = this.props.daten; if (!a) return go('Logbuch');
    if (a.lake) { const f = fenster(a.von, a.bis); stundenFuer(a.lake, f.a - HOUR, f.b + HOUR).then(d => this.setState({ hours: d.hours || [], grund: d.grund })); }
  }
  zeichne(el) {
    const a = this.props.daten, st = this.state || {};
    if (!el || !st.hours || el.__fertig) return;
    el.__fertig = true;
    el.innerHTML = st.hours.length ? verlaufSvg({ hours: st.hours, von: a.von, bis: a.bis, bisse: a.bisse, lake: a.lake, laeuft: a.laeuft })
      : `<p style="margin: 0; padding: 40px 0; text-align: center; font-size: 14px; color: #a39f93">${a.lake && a.lake.lat == null ? 'Das Gewässer hat keine Koordinaten – kein Wetterverlauf.' : 'Der Wetterverlauf kommt, sobald Netz da ist.'}</p>`;
  }
  /** „Deine Ruten auf der Karte“: Luftbild mit Angelplatz und allen Plätzen der Ruten (auch vor dem Umlegen). */
  rutenKarte(el) {
    const a = this.props.daten;
    if (!el || el.__fertig) return;
    el.__fertig = true;
    el.innerHTML = rutenKarteHtml(a.map, a.platz, a.linien);
  }
  /** Verlauf groß: ganzer Bildschirm, doppelt so hoch und viel breiter gezeichnet – seitlich schieben. Schließen mit ✕ oder Zurück. */
  gross() {
    const a = this.props.daten, st = this.state || {};
    if (!st.hours || document.querySelector('.verlauf-gross')) return;
    const o = document.createElement('div'); o.className = 'verlauf-gross'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Wetter und Bisse im Verlauf, groß');
    o.innerHTML = '<div class="vg-rolle">' + verlaufSvg({ hours: st.hours, von: a.von, bis: a.bis, bisse: a.bisse, lake: a.lake, laeuft: a.laeuft, weite: 760 }) + '</div><button type="button" class="vg-zu" aria-label="Schließen">✕</button>';
    const zu = () => { o.remove(); window.removeEventListener('popstate', zu); window.removeEventListener('hashchange', zu); };
    o.querySelector('.vg-zu').addEventListener('click', zu);
    window.addEventListener('popstate', zu); window.addEventListener('hashchange', zu);
    document.body.append(o);
    const r = o.querySelector('.vg-rolle'), svg = r.querySelector('svg');
    svg.removeAttribute('width'); svg.removeAttribute('height');
    // zum Ansitz rollen: Start steht links im Bild
    const f = fenster(a.von, a.bis); requestAnimationFrame(() => { r.scrollLeft = Math.max(0, r.scrollWidth * ((a.von - f.a) / (f.b - f.a)) - 130); });
  }
  renderVals() {
    const a = this.props.daten; if (!a) return {};
    const { s, lake, z, bisse } = a;
    const f = faktoren(bisse), m = muster(bisse, f);
    const h = halten(this, 'ansitz', () => {
      const n = z.eintraege.length;
      if (n && !window.confirm('Diesen Ansitz löschen? ' + (n === 1 ? 'Der eine Eintrag' : 'Alle ' + n + ' Einträge') + ' daraus (Fänge, Bisse, Notizen) ' + (n === 1 ? 'geht' : 'gehen') + ' mit weg.')) return;
      sicher(async () => { await ansitzLoeschen(s); toast('Ansitz gelöscht.'); go('Logbuch'); });
    });
    const ohneZeit = Math.max(0, z.fische - a.fische.length);
    const zeile = bisse.length
      ? (m.klar && m.merkmale ? m.merkmale[0].k + ' von ' + bisse.length + ' Bissen' : bisse.length + (bisse.length === 1 ? ' Biss' : ' Bisse')) +
        (bisse.length > 1 ? ' zwischen ' + tagUhr(bisse[0].ts) + ' und ' + tagUhr(bisse[bisse.length - 1].ts) + ' Uhr' : ' um ' + tagUhr(bisse[0].ts) + ' Uhr')
      : s.timed ? 'In diesem Ansitz ist kein Biss mit Uhrzeit eingetragen.' : 'Nachgetragen ohne Uhrzeiten – deshalb kein Muster nach Tageszeit oder Wetter.';
    return {
      zurueckLink: zurueckZu('Auswertung', s.endTs == null ? '#/Ansitz' : '#/Main'),   // dorthin zurück, woher man kam (Logbuch, Start, Ansitz …)
      id: s.id, bissParam: s.lakeId + '~' + s.id, lernParam: s.lakeId + '~a~' + s.id,
      beobLink: '#/Beobachtungen/a~' + s.id, beobText: (n => (n ? n + ' notiert' : 'noch keine'))(z.eintraege.filter(e => e.type === 'beobachtung').length),
      kopf: 'Ansitz · ' + zeitraumKurz(s),
      hinweis: ohneZeit ? `${ohneZeit} ${ohneZeit === 1 ? 'Fisch hat' : 'Fische haben'} noch keine Uhrzeit. Trag die Bisszeiten nach – dann rechnet die Auswertung mit allen.` : null,
      titel: m.titel, zeile,
      mitFaktoren: f.length > 0,
      faktoren: f.map(x => ({ label: x.label, wert: x.wert, anteil: x.detail || (x.k + ' von ' + x.n), farbe: x.n >= 3 && x.k / x.n >= 0.6 ? '#00FF5E' : '#ece8dc' })),
      verlaufRef: el => this.zeichne(el),
      gross: () => this.gross(),
      mitRuten: !!(a.map && a.map.image && a.linien.length), rutenRef: el => this.rutenKarte(el),
      rutenAria: 'Karte ' + (lake ? lake.short : '') + ' mit ' + (a.platz ? 'deinem Angelplatz und ' : '') + 'den Plätzen deiner Ruten: ' + a.linien.map(l => l.text).join(', '),
      // Ansitz löschen: 2 Sekunden halten → Mülleimer → antippen; hängen Einträge dran, fragt die App noch einmal
      h, loeschText: h.muell ? 'Mülleimer antippen' : 'Ansitz löschen · 2 Sek. halten'
    };
  }
}

dcSeite(V, Auswertung, async id => {
  const a = await ladeAnsitz(id);
  if (!a) return a;
  const map = await mapOf(a.s.lakeId);
  return Object.assign(a, { map, linien: rutenLagen(a.s).linien, platz: a.s.platz || (map && map.platz) || null });
}, { auch: ['auswertung'] });
