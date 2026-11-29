// Schnellstart vom App-Symbol (lange drücken → Fang eintragen, Fehlbiss, Angeln starten, Chancen heute).
// Die Adresse kommt als ./?schnell=… aus dem Manifest; hier wird sie in die passende Seite übersetzt.

const ZIELE = ['fang', 'fehlbiss', 'angeln', 'chancen'];

/** Liest ?schnell=… einmal aus und nimmt es aus der Adresse (Neuladen wiederholt es nicht). */
export function schnellLesen() {
  try {
    const u = new URL(location.href), w = u.searchParams.get('schnell');
    if (w == null) return null;
    u.searchParams.delete('schnell');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    return ZIELE.includes(w) ? w : null;
  } catch (e) { return null; }
}

const setzen = name => history.replaceState(null, '', location.pathname + location.search + '#/' + name);

/** Vor der ersten Seite: Ziel setzen. Gibt zurück, was nach dem Anzeigen noch zu tun ist. */
export async function schnellZiel(w) {
  const { laufenderAnsitz } = await import('./daten.js');
  const lauf = await laufenderAnsitz().catch(() => null);
  if (w === 'chancen') { setzen('ChancenHeute'); return null; }
  if (w === 'angeln') {
    if (lauf) { setzen('Ansitz'); return null; }
    setzen('Main'); return 'starten';
  }
  if (!lauf) { setzen('Main'); return 'keinAnsitz'; }
  if (w === 'fang') { setzen('Fang'); return null; }
  try { sessionStorage.setItem('krisiu-schnell', 'fehlbiss'); } catch (e) { /* dann nur der Ansitz */ }
  setzen('Ansitz'); return null;
}

/** Nach dem Anzeigen: Ansitz starten wie mit „Angeln starten“ oder Hinweis, dass keiner läuft. */
export async function schnellDanach(rest) {
  if (rest === 'starten') { const G = await import('../seiten/gemeinsam.js'); return G.ansitzStarten(); }
  if (rest === 'keinAnsitz') { const A = await import('./app.js'); A.toast('Gerade läuft kein Ansitz – tippe auf „Angeln starten“.', { ms: 5000 }); }
}
