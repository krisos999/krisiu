// Zwei-Finger-Zoom für alle Karten (Wunsch des Anglers 29.11.: der ganze ACW wirkt klein).
// Jede Kartenfläche trägt im Entwurf data-zoomrahmen; Umschalter, Legenden und Schilder darin tragen data-fest.
// Gezoomt wird nur per Stylesheet – die Laufzeit setzt Inline-Stile bei jedem Zeichnen zurück, das Stylesheet bleibt.
//   Rahmen:  transform translate(tx,ty) scale(s) + clip-path (zeigt weiter genau den alten Rahmen)
//   fest:    gegengerechnet (translate/scale), bleibt an seinem Platz und in seiner Größe
// Antippen und Markieren stimmen von selbst: die Seiten rechnen mit getBoundingClientRect des (gezoomten) Rahmens.
// Bedienung: zwei Finger auseinander/zusammen = zoomen, ein Finger ziehen (gezoomt) = verschieben,
// zwei Finger kurz antippen oder ganz zusammen = wieder ganzer See.
import { toast } from './app.js';

const MAX = 5, SCHWELLE = 6;
let blatt = null, rahmen = null, z = { s: 1, tx: 0, ty: 0 };
let geste = null, schluckKlickBis = 0;

function stilblatt() {
  if (!blatt) { blatt = document.createElement('style'); blatt.dataset.zoom = '1'; document.head.append(blatt); }
  return blatt;
}
const zahl = v => Math.round(v * 10000) / 10000;
const masse = r => ({ W: r.offsetWidth, H: r.offsetHeight });

/** Begrenzt Verschiebung und Faktor so, dass immer Karte im Rahmen ist. */
function begrenzen(r, s, tx, ty) {
  const { W, H } = masse(r);
  s = Math.max(1, Math.min(MAX, s));
  return { s, tx: Math.min(0, Math.max(W - W * s, tx)), ty: Math.min(0, Math.max(H - H * s, ty)) };
}

// Kommt im Rahmen etwas dazu (z. B. die Hot-Legende nach dem Umschalten), die festen Teile neu ausrichten
let beobachtet = null;
const wache = new MutationObserver(() => anwenden());
function beobachten() {
  const soll = rahmen && rahmen.isConnected && z.s > 1.001 ? rahmen : null;
  if (soll === beobachtet) return;
  wache.disconnect(); beobachtet = soll;
  if (soll) wache.observe(soll, { childList: true });
}
/** Schreibt die Regeln für den aktuellen Rahmen (oder leert sie bei Faktor 1). */
function anwenden() {
  beobachten();
  const b = stilblatt();
  if (!rahmen || !rahmen.isConnected || z.s <= 1.001) { b.textContent = '[data-zoomrahmen] { touch-action: pan-y; }'; return; }
  const { W, H } = masse(rahmen), { s, tx, ty } = z, name = rahmen.getAttribute('data-zoomrahmen');
  const rund = parseFloat(getComputedStyle(rahmen).borderTopLeftRadius) || 0;
  const sel = `#app [data-zoomrahmen="${name}"]`;
  // Die vergrößerte Karte darf die Seite nicht breiter machen (sonst verkleinert Chrome die ganze Seite – Fehler 29.11.)
  const regeln = [`[data-zoomrahmen] { touch-action: pan-y; }`, `#app :has(> [data-zoomrahmen="${name}"]) { overflow: clip; }`,
    `${sel} { transform: translate(${zahl(tx)}px, ${zahl(ty)}px) scale(${zahl(s)}); transform-origin: 0 0; touch-action: none; ` +
    `clip-path: inset(${zahl(-ty / s)}px ${zahl(W - (W - tx) / s)}px ${zahl(H - (H - ty) / s)}px ${zahl(-tx / s)}px round ${zahl(rund / s)}px); }`,
    `${sel} [data-pin] { scale: ${zahl(1 / s)}; }`, `${sel} [data-linie] { border-top-width: ${zahl(2 / s)}px !important; }`];   // Ruten-Marken bleiben gleich klein – gezoomt wird die Stelle genauer
  // Feste Teile: an ihrer Stelle (offsetLeft/Top) und in ihrer Größe lassen
  rahmen.querySelectorAll(':scope > [data-fest]').forEach(f => {
    const px = f.offsetLeft + rahmen.clientLeft, py = f.offsetTop + rahmen.clientTop, k = f.getAttribute('data-fest');   // + Rand: offsetLeft zählt ab Innenkante
    regeln.push(`${sel} > [data-fest="${k}"] { transform-origin: 0 0; translate: ${zahl((px * (1 - s) - tx) / s)}px ${zahl((py * (1 - s) - ty) / s)}px; scale: ${zahl(1 / s)}; }`);
  });
  b.textContent = regeln.join('\n');
}

function setzen(r, s, tx, ty) {
  if (rahmen !== r) { rahmen = r; }
  z = begrenzen(r, s, tx, ty);
  anwenden();
}
/** Zurück auf den ganzen Rahmen. */
export function zoomZurueck() { z = { s: 1, tx: 0, ty: 0 }; anwenden(); }
/** Für Prüfungen und Maus: Faktor s um den Punkt (cx, cy) in Bildschirm-Pixeln innerhalb des Rahmens. */
export function zoomAuf(r, s, cx, cy) {
  if (rahmen !== r) { rahmen = r; z = { s: 1, tx: 0, ty: 0 }; }
  const c = { x: (cx - z.tx) / z.s, y: (cy - z.ty) / z.s };     // Kartenpunkt unter (cx, cy) bleibt darunter
  setzen(r, s, cx - s * c.x, cy - s * c.y);
}
export const zoomStand = () => Object.assign({}, z);

// Ursprung des Rahmens ohne Zoom (Bildschirm-Pixel)
function ursprung(r) { const b = r.getBoundingClientRect(); return rahmen === r ? { x: b.left - z.tx, y: b.top - z.ty } : { x: b.left, y: b.top }; }
const mitte = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
const abstand = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

document.addEventListener('touchstart', ev => {
  const r = ev.target.closest && ev.target.closest('[data-zoomrahmen]');
  if (!r || (ev.target.closest('[data-fest]') && ev.touches.length < 2)) { if (ev.touches.length < 2) geste = null; return; }
  if (rahmen !== r) { rahmen = r; z = { s: 1, tx: 0, ty: 0 }; }
  const o = ursprung(r);
  if (ev.touches.length === 2) {
    const m = mitte(ev.touches[0], ev.touches[1]);
    geste = { art: 'zwei', r, o, d0: abstand(ev.touches[0], ev.touches[1]) || 1, m0: { x: m.x - o.x, y: m.y - o.y }, z0: Object.assign({}, z), t0: Date.now(), bewegt: false };
  } else if (ev.touches.length === 1 && z.s > 1.001) {
    const t = ev.touches[0];
    geste = { art: 'eins', r, p0: { x: t.clientX, y: t.clientY }, z0: Object.assign({}, z), bewegt: false };
  } else geste = null;
}, { passive: true });

document.addEventListener('touchmove', ev => {
  if (!geste) return;
  if (geste.art === 'zwei' && ev.touches.length === 2) {
    ev.preventDefault();
    const m = mitte(ev.touches[0], ev.touches[1]), d = abstand(ev.touches[0], ev.touches[1]);
    const s = geste.z0.s * d / geste.d0, mm = { x: m.x - geste.o.x, y: m.y - geste.o.y };
    const c = { x: (geste.m0.x - geste.z0.tx) / geste.z0.s, y: (geste.m0.y - geste.z0.ty) / geste.z0.s };   // Kartenpunkt unter der Anfangsmitte
    if (Math.abs(d - geste.d0) > SCHWELLE || Math.hypot(mm.x - geste.m0.x, mm.y - geste.m0.y) > SCHWELLE) geste.bewegt = true;
    setzen(geste.r, s, mm.x - Math.max(1, Math.min(MAX, s)) * c.x, mm.y - Math.max(1, Math.min(MAX, s)) * c.y);
  } else if (geste.art === 'eins' && ev.touches.length === 1) {
    const t = ev.touches[0], dx = t.clientX - geste.p0.x, dy = t.clientY - geste.p0.y;
    if (!geste.bewegt && Math.hypot(dx, dy) < SCHWELLE) return;
    geste.bewegt = true; ev.preventDefault();
    setzen(geste.r, geste.z0.s, geste.z0.tx + dx, geste.z0.ty + dy);
  }
}, { passive: false });

document.addEventListener('touchend', ev => {
  if (!geste) return;
  if (geste.art === 'zwei') {
    if (ev.touches.length < 2) {
      const kurz = Date.now() - geste.t0 < 350 && !geste.bewegt;
      if (kurz || z.s < 1.05) zoomZurueck();                 // zwei Finger kurz antippen = ganzer See
      schluckKlickBis = Date.now() + 450; geste = null;       // der Finger, der liegen bleibt, soll nix markieren
    }
  } else if (geste.art === 'eins') { if (geste.bewegt) schluckKlickBis = Date.now() + 450; geste = null; }
}, { passive: true });
document.addEventListener('touchcancel', () => { geste = null; }, { passive: true });

// Nach Ziehen oder Zoomen keinen Punkt setzen (Klick, der aus der Geste kommt)
document.addEventListener('click', ev => {
  if (Date.now() < schluckKlickBis && ev.target.closest && ev.target.closest('[data-zoomrahmen]') && !ev.target.closest('[data-fest]')) { ev.stopPropagation(); ev.preventDefault(); }
}, true);

// Am Rechner: Strg + Mausrad (auch Zwei-Finger-Zoom auf dem Trackpad)
document.addEventListener('wheel', ev => {
  const r = ev.ctrlKey && ev.target.closest && ev.target.closest('[data-zoomrahmen]');
  if (!r) return;
  ev.preventDefault();
  const o = ursprung(r);
  if (rahmen !== r) { rahmen = r; z = { s: 1, tx: 0, ty: 0 }; }
  zoomAuf(r, z.s * Math.exp(-ev.deltaY / 300), ev.clientX - o.x, ev.clientY - o.y);
}, { passive: false });

// Neue Seite: Zoom zurück; einmal sagen, dass es ihn gibt
window.addEventListener('hashchange', () => { rahmen = null; z = { s: 1, tx: 0, ty: 0 }; anwenden(); setTimeout(tippEinmal, 900); });
function tippEinmal() {
  try {
    if (localStorage.getItem('krisiu-zoom-tipp') || !document.querySelector('#app [data-zoomrahmen]')) return;
    localStorage.setItem('krisiu-zoom-tipp', '1');
    toast('Tipp: Karte mit zwei Fingern vergrößern. Zwei Finger kurz antippen – wieder ganzer See.', { ms: 5000 });
  } catch (e) { /* ohne Speicher kein Tipp */ }
}
anwenden();
