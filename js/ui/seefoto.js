// Fotos je Gewässer (Wunsch 30.11.): Am VSA nur VSA-Bilder, am ACW nur ACW-Bilder.
// Die Seiten tragen die Bilder als CSS (aus dem Entwurf): Grundbild = VSA, html[data-see="ACW"] = ACW,
// html[data-see="andere"] = kein Bild. Hier wird nur festgelegt, welches Gewässer gerade „im Blick“ ist.
// Seit 0.64.0 steht daneben das Kürzel selbst (html[data-see-kurz="ERLE"]): der Kopf im Ansitz zeigt an der Erle ihr Luftbild
// (Wahl des Anglers vom 29.12., bis er eigene Fotos schickt). Alle anderen Seiten bleiben an der Erle ohne Bild.
import { lakes } from '../core/repo.js';
import { laufenderAnsitz, beendeteAnsitze } from './daten.js';
import { isNum } from '../core/util.js';

/** Gewässer für Start und Fotos: wo zuletzt geangelt wurde (laufender Ansitz zuerst), aufgefüllt mit weiteren Gewässern mit Lage. */
export function seenFuerStart(alle, lauf, fertig, anzahl = 1) {
  const mitLage = alle.filter(l => isNum(l.lat)), ids = [];
  if (lauf && lauf.lakeId && !mitLage.some(l => l.id === lauf.lakeId)) return [];   // Ansitz an einem Gewässer ohne Lage: keine Sterne eines anderen Sees
  for (const s of [lauf, ...fertig]) if (s && s.lakeId && !ids.includes(s.lakeId) && mitLage.some(l => l.id === s.lakeId)) ids.push(s.lakeId);
  for (const l of mitLage) if (!ids.includes(l.id)) ids.push(l.id);
  return ids.slice(0, anzahl).map(id => mitLage.find(l => l.id === id));
}

const art = short => (short === 'VSA' || short === 'ACW' ? short : 'andere');
let imBlick = null, zug = 0, fest = false;
function setze(short) {
  const h = document.documentElement;
  if (short) { h.dataset.see = art(short); h.dataset.seeKurz = short; } else { delete h.dataset.see; delete h.dataset.seeKurz; }
}

/** Kurzname des Gewässers im Blick (nur lokale Daten, kein Netz). */
export async function seeImBlick() {
  const [lauf, fertig, alle] = await Promise.all([laufenderAnsitz(), beendeteAnsitze(), lakes.list()]);
  if (lauf) { const eigen = alle.find(x => x.id === lauf.lakeId); if (eigen) return eigen.short; }
  const l = seenFuerStart(alle, lauf, fertig)[0];
  return l ? l.short : null;
}

/** Bei jedem Seitenwechsel: Fotos des Gewässers im Blick (vor dem Zeichnen, damit nichts umspringt). */
export async function fotosFuerSeite() {
  const z = ++zug; fest = false;
  try {
    const s = await seeImBlick();
    imBlick = s;
    if (z === zug && !fest) setze(s);
  } catch (e) { /* ohne Speicher bleibt das Grundbild */ }
}

/** Eine Seite legt das Gewässer selbst fest (Ansitz planen: gewählter See). null = wieder das Gewässer im Blick. */
export function seeFoto(short) {
  fest = !!short;
  setze(short || imBlick);
}
