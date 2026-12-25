// Foto-Karte der Startseite: „Wetter im Bild“ (das Wetter des gewählten Tages liegt als Bewegung über dem Foto) und „Schnur läuft“
// (ein Lichtpunkt läuft die Angelschnur entlang, an guten Tagen öfter). Reine Regeln, ohne Anzeige.
import { isNum } from '../core/util.js';

const HOUR = 3600000, DAY = 24 * HOUR;
/** Das Bissanzeiger-Foto (925 × 814) liegt als „cover“ mit 50 % / 38 % in der Karte. Die Schnur läuft im Foto von … nach …. */
export const FOTO = { w: 925, h: 814, ax: 0.5, ay: 0.38, schnur: [[538, 360], [901, 628]] };

/** Das Wetter für die Karte, genau ein Zustand:
 *  'gewitter' · 'schnee1'…'schnee3' · 'regen1'…'regen3' (leicht, mäßig, stark) · 'nebel' · 'bedeckt' · 'wolkig' · 'sonne' ·
 *  nachts (nur heute, wenn es draußen dunkel ist) 'sterne' oder 'nacht' · '' wenn nichts bekannt ist.
 *  Heute zählen die nächsten sechs Stunden (was gerade ist und gleich kommt), an den anderen Tagen 6 bis 22 Uhr.
 *  Niederschlag geht vor Nebel, Nebel vor Wolken. */
export function fotoWetter(hours, tagMs, jetztMs = Date.now(), dunkel = false) {
  const heute = jetztMs >= tagMs && jetztMs < tagMs + DAY;
  const von = heute ? jetztMs - HOUR : tagMs + 6 * HOUR, bis = heute ? jetztMs + 6 * HOUR : tagMs + 22 * HOUR;
  const std = (hours || []).filter(h => h.t >= von && h.t < bis);
  if (!std.length) return '';
  const nass = std.filter(h => isNum(h.precipMm) && h.precipMm >= 0.1), summe = nass.reduce((s, h) => s + h.precipMm, 0);
  if (summe >= (heute ? 0.3 : 1) || nass.length >= (heute ? 2 : 3)) {
    const temp = nass.map(h => h.tempC).filter(isNum), kalt = temp.length ? temp.reduce((s, x) => s + x, 0) / temp.length <= 0.5 : false;
    if (!kalt && nass.some(h => h.art === 'thunderstorm')) return 'gewitter';
    const spitze = Math.max(...nass.map(h => h.precipMm)) * (kalt ? 2 : 1);   // Schnee: dieselbe Wassermenge fällt dichter
    return (kalt ? 'schnee' : 'regen') + (spitze >= 2 ? 3 : spitze >= 0.5 ? 2 : 1);
  }
  const neblig = std.filter(h => h.art === 'fog' || (isNum(h.sichtM) && h.sichtM < 1000)).length;
  if (neblig >= (heute ? 2 : 4)) return 'nebel';
  const wolken = std.map(h => h.cloudPct).filter(isNum);
  if (!wolken.length) return '';
  const w = wolken.reduce((s, x) => s + x, 0) / wolken.length;
  if (heute && dunkel) return w >= 75 ? 'nacht' : 'sterne';
  return w >= 75 ? 'bedeckt' : w >= 35 ? 'wolkig' : 'sonne';
}

/** Punkt des Fotos (in Foto-Pixeln) → Punkt in der Karte (Breite W, Höhe H), so wie der Browser das Bild als „cover“ legt. */
export function fotoPunkt(W, H, px, py) {
  const s = Math.max(W / FOTO.w, H / FOTO.h);
  return [(W - FOTO.w * s) * FOTO.ax + px * s, (H - FOTO.h * s) * FOTO.ay + py * s];
}

const r1 = n => Math.round(n * 10) / 10;
/** Lage der Schnur in der Karte: Anfang, Länge und Winkel – als Stil für das Element, auf dem der Lichtpunkt läuft. */
export function schnurStil(W, H = 296) {
  const [a, b] = FOTO.schnur.map(([x, y]) => fotoPunkt(W, H, x, y)), dx = b[0] - a[0], dy = b[1] - a[1], l = r1(Math.hypot(dx, dy));
  return 'left: ' + r1(a[0]) + 'px; top: ' + r1(a[1]) + 'px; width: ' + l + 'px; --l: ' + l + 'px; transform: rotate(' + r1(Math.atan2(dy, dx) * 180 / Math.PI) + 'deg)';
}

/** Wie oft die Schnur läuft: 5 Sterne alle 6 s, 4 Sterne alle 9 s, 3 Sterne alle 14 s, darunter gar nicht. */
export const schnurTakt = n => (n >= 5 ? '5' : n === 4 ? '4' : n === 3 ? '3' : '');
