// Futterplatz-Tagebuch: alle Futter-Gaben an einem Gewässer – im Ansitz (session.feedings) und ohne Ansitz (lake.feedings) –
// und die Frage, ob Vorfüttern mehr Bisse bringt. Reine Rechnung, ohne Anzeige.
import { parseLocal } from './util.js';

export const VOR_TAGE = 3;          // Vorfüttern zählt, wenn in den 3 Tagen vor dem Ansitz gefüttert wurde
export const MIN_ANSITZE = 3;       // so viele Ansitze braucht jede Seite, bevor die App etwas dazu sagt
const TAG = 86400000;
const zeit = t => { const d = parseLocal(t); return d ? d.getTime() : NaN; };

/** Alle Gaben an einem Gewässer, neueste zuerst. art: 'vor' (ohne Ansitz eingetragen) oder 'ansitz'. */
export function gaben(lake, ansitze) {
  const out = [];
  (lake.feedings || []).forEach(f => out.push({ key: 'v:' + f.id, art: 'vor', id: f.id, ts: zeit(f.time), kg: f.kg || 0, type: f.type || null, wo: f.wo || null }));
  (ansitze || []).filter(s => s.lakeId === lake.id).forEach(s => (s.feedings || []).forEach((f, i) =>
    out.push({ key: 'a:' + s.id + ':' + i, art: 'ansitz', sid: s.id, idx: i, ts: zeit(f.time), kg: f.kg || 0, type: f.type || null, wo: f.rod || null })));
  return out.filter(g => !Number.isNaN(g.ts)).sort((a, b) => b.ts - a.ts);
}

/** Summe und Anzahl der Gaben in den letzten `tage` Tagen. */
export function summe(liste, tage = 7, jetztMs = Date.now()) {
  const l = liste.filter(g => g.ts > jetztMs - tage * TAG && g.ts <= jetztMs);
  return { kg: l.reduce((x, g) => x + g.kg, 0), n: l.length };
}

/** „heute“, „gestern“, „vor N Tagen“ – nach Kalendertagen. */
export function seit(ts, jetztMs = Date.now()) {
  const a = new Date(ts), b = new Date(jetztMs);
  const n = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / TAG);
  return n <= 0 ? 'heute' : n === 1 ? 'gestern' : 'vor ' + n + ' Tagen';
}

/** Beendete Ansitze am Gewässer, geteilt in „mit Vorfüttern“ und „ohne“. bisse(s) liefert die Bisse eines Ansitzes. */
export async function bilanz(lake, ansitze, liste, bisse) {
  const mit = { n: 0, bisse: 0 }, ohne = { n: 0, bisse: 0 };
  for (const s of (ansitze || []).filter(x => x.lakeId === lake.id && x.endTs != null)) {
    const vor = liste.some(g => g.ts < s.startTs && g.ts >= s.startTs - VOR_TAGE * TAG);
    const z = vor ? mit : ohne; z.n += 1; z.bisse += await bisse(s);
  }
  mit.je = mit.n ? mit.bisse / mit.n : null; ohne.je = ohne.n ? ohne.bisse / ohne.n : null;
  return { mit, ohne };
}

/** Ein ehrlicher Satz zur Bilanz: erst ab MIN_ANSITZE je Seite, und nur bei deutlichem Unterschied. */
export function urteil(b) {
  if (!b.mit.n && !b.ohne.n) return 'Noch kein beendeter Ansitz an diesem Gewässer.';
  if (b.mit.n < MIN_ANSITZE || b.ohne.n < MIN_ANSITZE) return 'Noch zu wenig Ansitze für eine Aussage – es braucht je ' + MIN_ANSITZE + ' mit und ohne Vorfüttern.';
  const d = b.mit.je - b.ohne.je, gross = Math.max(b.mit.je, b.ohne.je);
  if (gross === 0 || Math.abs(d) < 0.3 || Math.abs(d) / gross < 0.2) return 'Bisher kein klarer Unterschied.';
  return (d > 0 ? 'Mit Vorfüttern bisher mehr Bisse je Ansitz.' : 'Mit Vorfüttern bisher weniger Bisse je Ansitz.') + ' Bei so wenigen Ansitzen ist das ein Hinweis, kein Beweis.';
}
