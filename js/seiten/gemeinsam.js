// Gemeinsame Abläufe der Entwurfs-Seiten.
import { sessions } from '../core/repo.js';
import { getPosition, nearestLake } from '../core/geo.js';
import { go, toast, sicher } from '../ui/app.js';
import { jetzt, alleSeen, beendeteAnsitze, laufenderAnsitz } from '../ui/daten.js';
import { planFuer } from '../core/plaene.js';

/** „Angeln starten“: Gewässer über den Standort erkennen und den Ansitz sofort beginnen. */
let startet = false;
export async function ansitzStarten() {
  if (startet) return;                 // zweiter Tipp, während der Standort gesucht wird: kein zweiter Ansitz
  startet = true;
  try { return await starten(); } finally { startet = false; }
}
async function starten() {
  // Einmal fragen, ob Krisiu die Ansitz-Mitteilung (Biss! · Sprechen) zeigen darf – geht auch ohne eigenen Server.
  // Direkt beim Antippen fragen, solange das Handy den Tipp noch als Bedienung zählt.
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().then(p => { if (p === 'granted') window.dispatchEvent(new Event('krisiu-erlaubnis')); }).catch(() => {}); } catch (e) { /* alte Browser */ }
  const seen = await alleSeen();
  if (!seen.length) return go('GewaesserNeu', 'start');
  let lake = seen.length === 1 ? seen[0] : null, pos = null;
  if (!lake) {
    toast('Standort wird gesucht …', { ms: 6000 });
    try {
      pos = await getPosition({ timeoutMs: 7000 });
      const n = nearestLake(pos, seen);
      if (n && n.distanceM < 3000) lake = n.lake;
    } catch (e) { /* ohne Standort: wählen lassen */ }
  }
  if (!lake) return go('Gewaesser');
  return ansitzAnlegen(lake, null, true, pos);
}

/** Legt den Ansitz an: Ruten wie beim letzten Ansitz am selben See (oder so viele wie gewählt), Mitteilung, weiter zum Ansitz. */
export async function ansitzAnlegen(lake, ruten, erkannt, pos = null) {
  if (await laufenderAnsitz()) return go('Ansitz');   // es läuft schon einer – nie zwei offene Ansitze
  const vorher = (await beendeteAnsitze()).find(s => s.lakeId === lake.id);
  const setups = vorher && Array.isArray(vorher.rodSetups) && vorher.rodSetups.length
    ? vorher.rodSetups.map((r, i) => Object.assign({}, r, { nr: i + 1 }))
    : [{ nr: 1 }, { nr: 2 }];
  // Gibt es für heute einen Plan an diesem See? Dann liegen die Ruten schon so, wie du sie geplant hast.
  const plan = await planFuer(lake.id, jetzt().slice(0, 10)).catch(() => null);
  if (plan && plan.rods && plan.rods.length) {
    setups.length = 0; plan.rods.forEach((r, i) => setups.push(Object.assign({}, r, { nr: i + 1 })));
    try { sessionStorage.setItem('krisiu-plan', 'Dein Plan ist übernommen · ' + setups.length + (setups.length === 1 ? ' Rute' : ' Ruten')); } catch (e) { /* ohne Hinweis */ }
  }
  if (ruten) { while (setups.length < ruten) setups.push({ nr: setups.length + 1 }); setups.length = ruten; }
  const s = await sicher(() => sessions.save({ lakeId: lake.id, start: jetzt(), rods: setups.length, rodSetups: setups, feedings: [], erkannt: !!erkannt }));
  if (s) {
    import('../core/mitteilungen.js').then(M => M.ansitzMelden(s, lake)).catch(() => {});
    // Angelplatz von selbst eintragen: Standort fragen (läuft nebenher, hält den Start nicht auf).
    import('../core/platz.js').then(P => P.platzEintragen(s.id, { pos })).then(r => { if (r && r.platz) toast('Angelplatz aus deinem Standort eingetragen'); }).catch(() => {});
    go('Countdown');   // 3 – 2 – 1, dann Ansitz
  }
}
