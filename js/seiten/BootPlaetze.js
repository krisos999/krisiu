// Plätze aus KrisiuBoot übernehmen. Die App öffnet diese Seite mit den Plätzen in der Adresse (hinter #, bleibt auf dem Handy).
import { h, route, seite, kopf, toast, go, sicher } from '../ui/app.js';
import { alleSeen } from '../ui/daten.js';
import { bootLesen, bootSpeichern, bootGeloeschte, bootLoeschen, bootBehalten } from '../core/bootlive.js';

let letzte = null, uebernommen = false;   // Adresse gleich wieder sauber machen, die Plätze bleiben so lange im Speicher
route('BootPlaetze', async param => {
  if (param) { letzte = param; uebernommen = false; history.replaceState(null, '', '#/BootPlaetze'); }
  if (!letzte) { go('KantenFinder'); return h('div'); }
  const d = bootLesen(letzte), lake = (await alleSeen()).find(l => (l.short || '').toUpperCase() === d.s);
  if (!lake) throw new Error('Das Gewässer ' + d.s + ' gibt es in Krisiu noch nicht.');
  const ende = () => { letzte = null; uebernommen = false; go('KantenFinder'); };
  const weg = await bootGeloeschte(lake, d.w);
  // Erst die neuen Plätze, danach die Frage zu den gelöschten
  const fertig = () => { if (!uebernommen && d.p.length && weg.length) { uebernommen = true; go('BootPlaetze'); } else ende(); };
  if (!d.p.length || uebernommen) {
    if (!weg.length) { ende(); return h('div'); }
    const m = weg.length, einer = m === 1;
    const loe = h('button', { class: 'btn', type: 'button', style: 'height:64px;font-size:20px;font-weight:700;background:#ff6b5e;color:#000', onclick: async () => {
      loe.disabled = true;
      const k = await sicher(() => bootLoeschen(weg));
      if (k == null) { loe.disabled = false; return; }
      toast(k + (k === 1 ? ' Platz' : ' Plätze') + ' am ' + lake.short + ' gelöscht.', { ms: 4500 });
      ende();
    } }, einer ? 'Hier auch löschen' : 'Alle ' + m + ' hier auch löschen');
    return seite([
      h('div', { class: 'block' }, kopf({ zurueck: ende, pille: lake.short }), h('h1', {}, 'In KrisiuBoot gelöscht'),
        h('p', { class: 'unter' }, einer ? 'Diesen Platz hast du in KrisiuBoot gelöscht. Soll er auch im Fangbuch weg?' : 'Diese Plätze hast du in KrisiuBoot gelöscht. Sollen sie auch im Fangbuch weg?'),
        ...weg.map(q => h('div', { class: 'karte' }, h('strong', {}, q.name), h('span', { class: 'unter' }, q.depthM != null ? String(q.depthM.toFixed(2)).replace('.', ',') + ' m' : 'ohne Tiefe')))),
      h('div', { class: 'block' }, loe, h('button', { class: 'btn neutral', type: 'button', onclick: async () => { await sicher(() => bootBehalten(weg)); ende(); } }, 'Behalten'))
    ]);
  }
  const n = d.p.length, eins = n === 1;
  const ja = h('button', { class: 'btn gruen', type: 'button', style: 'height:64px;font-size:22px;font-weight:700;color:#000', onclick: async () => {
    ja.disabled = true;
    const r = await sicher(() => bootSpeichern(lake, d.p));
    if (!r) { ja.disabled = false; return; }
    toast([r.neu ? r.neu + (r.neu === 1 ? ' Platz neu' : ' Plätze neu') : '', r.alt ? r.alt + ' aktualisiert' : ''].filter(Boolean).join(', ') + ' am ' + lake.short + '.', { ms: 4500 });
    fertig();
  } }, eins ? 'Platz übernehmen' : n + ' Plätze übernehmen');
  return seite([
    h('div', { class: 'block' }, kopf({ zurueck: fertig, pille: lake.short }), h('h1', {}, 'Aus KrisiuBoot'),
      h('p', { class: 'unter' }, eins ? 'Diesen Platz als Spot ins Fangbuch übernehmen?' : 'Diese Plätze als Spots ins Fangbuch übernehmen?'),
      ...d.p.map(q => h('div', { class: 'karte' }, h('strong', {}, q.name), h('span', { class: 'unter' },
        [q.tiefe != null ? q.tiefe.toFixed(2).replace('.', ',') + ' m ' + (q.gemessen ? 'gemessen' : 'laut Karte') : 'ohne Tiefe', q.lat.toFixed(5) + ', ' + q.lon.toFixed(5)].join(' · '))))),
    h('div', { class: 'block' }, ja, h('button', { class: 'btn neutral', type: 'button', onclick: fertig }, 'Nicht übernehmen'))
  ]);
});
