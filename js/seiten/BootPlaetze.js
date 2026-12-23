// Plätze aus Boot Live übernehmen. Die App öffnet diese Seite mit den Plätzen in der Adresse (hinter #, bleibt auf dem Handy).
import { h, route, seite, kopf, toast, go, sicher } from '../ui/app.js';
import { alleSeen } from '../ui/daten.js';
import { bootLesen, bootSpeichern } from '../core/bootlive.js';

let letzte = null;   // Adresse gleich wieder sauber machen, die Plätze bleiben so lange im Speicher
route('BootPlaetze', async param => {
  if (param) { letzte = param; history.replaceState(null, '', '#/BootPlaetze'); }
  if (!letzte) { go('KantenFinder'); return h('div'); }
  const d = bootLesen(letzte), lake = (await alleSeen()).find(l => (l.short || '').toUpperCase() === d.s);
  if (!lake) throw new Error('Das Gewässer ' + d.s + ' gibt es in Krisiu noch nicht.');
  const fertig = () => { letzte = null; go('KantenFinder'); };
  if (!d.p.length) { fertig(); return h('div'); }
  const n = d.p.length, eins = n === 1;
  const ja = h('button', { class: 'btn gruen', type: 'button', style: 'height:64px;font-size:22px;font-weight:700;color:#000', onclick: async () => {
    ja.disabled = true;
    const r = await sicher(() => bootSpeichern(lake, d.p));
    if (!r) { ja.disabled = false; return; }
    toast([r.neu ? r.neu + (r.neu === 1 ? ' Platz neu' : ' Plätze neu') : '', r.alt ? r.alt + ' aktualisiert' : ''].filter(Boolean).join(', ') + ' am ' + lake.short + '.', { ms: 4500 });
    fertig();
  } }, eins ? 'Platz übernehmen' : n + ' Plätze übernehmen');
  return seite([
    h('div', { class: 'block' }, kopf({ zurueck: fertig, pille: lake.short }), h('h1', {}, 'Aus Boot Live'),
      h('p', { class: 'unter' }, eins ? 'Diesen Platz als Spot ins Fangbuch übernehmen?' : 'Diese Plätze als Spots ins Fangbuch übernehmen?'),
      ...d.p.map(q => h('div', { class: 'karte' }, h('strong', {}, q.name), h('span', { class: 'unter' },
        [q.tiefe != null ? q.tiefe.toFixed(2).replace('.', ',') + ' m ' + (q.gemessen ? 'gemessen' : 'laut Karte') : 'ohne Tiefe', q.lat.toFixed(5) + ', ' + q.lon.toFixed(5)].join(' · '))))),
    h('div', { class: 'block' }, ja, h('button', { class: 'btn neutral', type: 'button', onclick: fertig }, 'Nicht übernehmen'))
  ]);
});
