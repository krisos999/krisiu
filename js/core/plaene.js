// Ruten-Pläne: zu einem Tag oder Zeitraum an einem Gewässer vorab festgelegte Ruten (Spot, Lage, Köder).
// Am Wasser übernimmt „Angeln starten“ den passenden Plan. Liegt in den Einstellungen des Geräts.
import { settings } from './repo.js';

const KEY = 'plaene';
const tage = p => (Date.parse(p.bis) - Date.parse(p.von)) / 864e5;

export async function plaene() { const l = await settings.get(KEY, []); return Array.isArray(l) ? l : []; }
/** Der Plan, der diesen Tag abdeckt – der genaueste (kürzeste Zeitraum) gewinnt. */
export async function planFuer(lakeId, isoTag) {
  return (await plaene()).filter(p => p.lakeId === lakeId && p.von <= isoTag && isoTag <= p.bis).sort((a, b) => tage(a) - tage(b))[0] || null;
}
export async function planGenau(lakeId, von, bis) { return (await plaene()).find(p => p.lakeId === lakeId && p.von === von && p.bis === bis) || null; }
export async function planSpeichern(plan) {
  const alt = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);          // Abgelaufenes räumt sich nach 30 Tagen weg
  const rest = (await plaene()).filter(p => p.bis >= alt && !(p.lakeId === plan.lakeId && p.von === plan.von && p.bis === plan.bis));
  await settings.set(KEY, rest.concat([Object.assign({}, plan, { gespeichert: Date.now() })]));
}
export async function planLoeschen(lakeId, von, bis) {
  await settings.set(KEY, (await plaene()).filter(p => !(p.lakeId === lakeId && p.von === von && p.bis === bis)));
}
/** Kurztext: „Rute 1: Rinne · Boilie – Rute 2: 120 m · Pop-up“ */
export const planText = p => (p.rods || []).map(r => 'Rute ' + r.nr + ': ' + ([r.spot || (r.entfernungM ? r.entfernungM + ' m' : r.kx != null ? 'eigene Stelle' : null), (r.koeder || []).join(' + ') || null].filter(Boolean).join(' · ') || 'offen')).join(' – ');
