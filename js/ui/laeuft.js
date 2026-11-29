// „Ansitz läuft“ – kleine Anzeige oben auf jeder Seite, solange ein Ansitz läuft. Tippen führt zum Ansitz.
// Aussehen 1:1 wie im Entwurf (umbau/ueberall.py). Auf der Ansitz-Seite selbst steht es schon groß da.
import { on } from '../core/bus.js';
import { lakes } from '../core/repo.js';
import { laufenderAnsitz } from './daten.js';
import { dauer } from './app.js';

const STIL = "position: fixed; top: 4px; left: 50%; transform: translateX(-50%); z-index: 40; display: flex; align-items: center; gap: 7px; height: 22px; box-sizing: border-box; padding: 0 11px; " +
  "border-radius: 999px; border: 1px solid #00FF5E; background: #0c0c0c; font: 600 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.12em; text-transform: uppercase; color: #ece8dc; white-space: nowrap; text-decoration: none";
const PUNKT = 'width: 8px; height: 8px; flex: none; border-radius: 50%; background: #00FF5E; box-shadow: 0 0 6px #00FF5E';
let el = null, text = null;

const aufAnsitz = () => ['ansitz', 'countdown', 'spiel'].includes(((location.hash || '').split('/')[1] || '').toLowerCase());
let lauf = 0;

async function zeigen() {
  const nr = ++lauf;                                   // mehrere Auslöser kurz nacheinander: nur der letzte zählt
  const s = aufAnsitz() ? null : await laufenderAnsitz().catch(() => null);
  const lake = s ? await lakes.get(s.lakeId).catch(() => null) : null;
  if (nr !== lauf) return;
  if (!s || aufAnsitz()) { if (el) el.style.display = 'none'; return; }
  if (!el) {
    el = document.createElement('a'); el.href = '#/Ansitz'; el.dataset.ueberall = 'ansitz'; el.setAttribute('aria-label', 'Ansitz läuft – zum Ansitz'); el.style.cssText = STIL;
    const p = document.createElement('span'); p.style.cssText = PUNKT; text = document.createElement('span'); el.append(p, text); document.body.append(el);
  }
  text.textContent = ['Ansitz läuft', lake ? lake.short : null, dauer(Date.now() - s.startTs)].filter(Boolean).join(' · ');
  el.style.display = 'flex';
}

export function ansitzAnzeige() {
  window.addEventListener('hashchange', zeigen);
  on('data', zeigen);
  setInterval(zeigen, 30000);
  zeigen();
}
