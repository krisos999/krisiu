// Lernstand je See für „Krisiu lernt dich“ und „Chancen heute“: beendete Ansitze + ihre Einträge + DWD-Stundenwerte
// → Lern-Beispiele (lernen.js). Wetter vergangener Ansitze bleibt auf dem Gerät (stundenFuer merkt es sich).

import { HOUR, DAY } from '../core/util.js';
import { beendeteAnsitze, eintraegeVon, stundenFuer } from './daten.js';
import { beispiel, lerne, gelernt, rueckblick, tagMerkmale, persoenlich, AB_PERSOENLICH, MERKMALE } from './lernen.js';

const merk = new Map();   // je See: { schluessel, at, wert } – innerhalb einer Minute nicht neu rechnen

/** Alles, was Krisiu an einem See über dich weiß. */
export async function lernStand(lake) {
  if (!lake) return null;
  const alle = (await beendeteAnsitze()).filter(s => s.lakeId === lake.id && s.endTs && s.endTs > s.startTs).sort((a, b) => a.startTs - b.startTs);
  const schluessel = alle.map(s => s.id + ':' + s.endTs).join('|');
  const alt = merk.get(lake.id);
  if (alt && alt.schluessel === schluessel && Date.now() - alt.at < 60000) return alt.wert;
  const liste = [];
  for (const s of alle) {
    const e = await eintraegeVon(s).catch(() => []);
    const d = await stundenFuer(lake, s.startTs - DAY - 4 * HOUR, (s.endTs || s.startTs) + DAY + HOUR).catch(() => ({ hours: [] }));
    const b = beispiel(s, e, d.hours || [], lake.art);
    b.s = s;
    liste.push(b);
  }
  const modell = lerne(liste);
  const wert = { lake, liste, modell, gelernt: gelernt(modell, liste, lake.art), rueck: rueckblick(liste), n: modell.n, alle: alle.length };
  merk.set(lake.id, { schluessel, at: Date.now(), wert });
  return wert;
}

/** Persönliche Sterne für einen Tag aus der Tagesbewertung (tagesBewertung in seiten/wetter.js). */
export function heuteFuerDich(stand, bw) {
  if (!stand || !bw || !bw.t || !bw.b) return null;
  const tag = tagMerkmale(bw.hours || [], bw.tagMs, stand.lake.art);
  if (!tag) return null;
  const p = persoenlich(stand.modell, tag);
  // Welche Wetterlage macht heute den Unterschied? Die mit dem größten gelernten Ausschlag.
  let grund = null;
  if (stand.n >= AB_PERSOENLICH) {
    stand.gelernt.forEach(g => {
      const i = MERKMALE.findIndex(m => m.key === g.key);
      if (i >= 0 && tag.x[i] && g.stufe !== 'zuWenig' && Math.abs(g.delta) >= 0.25 && (!grund || Math.abs(g.delta) > Math.abs(grund.delta))) grund = g;
    });
  }
  return { allg: bw.b.sterne, pers: p.sterne, gleich: p.gleich, grund };
}
