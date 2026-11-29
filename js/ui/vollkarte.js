// Karte im Vollbild (Wunsch des Anglers 29.11.): die Karte auf dem ganzen Bildschirm, auch quer; zoomen und schieben.
// Jede Kartenfläche ([data-zoomrahmen]) hat einen Knopf [data-vollbild]. Der Vollbild-Blick zeigt eine Kopie der Karte –
// Luftbild, Tiefe oder Hot Spots wie auf der Seite gewählt (Umschalter im Vollbild schaltet die Seite mit um).
// Die Grundkarte (SVG mit viewBox in Karten-Koordinaten) wird auf das ganze Luftbild erweitert, damit quer mehr vom See zu sehen ist.
// Nur ansehen: Antippen setzt hier nichts. Schließen mit ✕ oder der Zurück-Taste des Handys.

import { route } from './app.js';

const MAX = 8;
// Der Knopf ist im Entwurf ein Link auf die Tafel „Karte im Vollbild“. Kommt man je ohne Skript dort an: zurück zur Seite.
route('KarteVollbild', async () => { setTimeout(() => history.back(), 0); return document.createElement('div'); });
let offen = null;

function stil() {
  if (document.getElementById('vollkarte-stil')) return;
  const s = document.createElement('style'); s.id = 'vollkarte-stil';
  s.textContent = `
.vollkarte { position: fixed; inset: 0; z-index: 9000; background: #000; overflow: hidden; touch-action: none; overscroll-behavior: contain; }
.vollkarte .vk-welt { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; }
.vollkarte .vk-welt * { pointer-events: none; }
.vollkarte .vk-welt [data-pin] { scale: var(--pin, 1); }
.vollkarte .vk-welt [data-linie] { border-top-width: calc(2px * var(--pin, 1)) !important; }
.vollkarte.vk-tippbar { cursor: crosshair; }
.vollkarte .vk-wahl { margin-right: auto; }
.vollkarte .vk-leiste { position: absolute; top: max(10px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); left: max(10px, env(safe-area-inset-left)); display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; align-items: center; z-index: 2; pointer-events: none; }
.vollkarte .vk-leiste > * { pointer-events: auto; }
.vollkarte .vk-knopf { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 44px; height: 44px; padding: 0 12px; box-sizing: border-box; border-radius: 22px; border: 1px solid #444; background: rgba(0,0,0,.78); color: #ece8dc; font: 600 15px/1 'Barlow Condensed', sans-serif; letter-spacing: .08em; text-transform: uppercase; cursor: pointer; }
.vollkarte .vk-ansicht { display: flex; padding: 2px; border-radius: 22px; border: 1px solid #444; background: rgba(0,0,0,.78); }
.vollkarte .vk-ansicht button { height: 38px; padding: 0 11px; white-space: nowrap; border: 0; border-radius: 19px; background: transparent; color: #ece8dc; font: 600 14px/1 'Barlow Condensed', sans-serif; letter-spacing: .06em; text-transform: uppercase; cursor: pointer; }
.vollkarte .vk-ansicht button[aria-pressed="true"] { background: #00FF5E; color: #000; }
.vollkarte .vk-unten { position: absolute; left: max(10px, env(safe-area-inset-left)); bottom: max(10px, env(safe-area-inset-bottom)); z-index: 2; }
.vollkarte .vk-unten > * { position: static !important; transform: none !important; translate: none !important; scale: none !important; }
.vollkarte .vk-tipp { position: absolute; left: 16px; right: 16px; margin-inline: auto; width: fit-content; bottom: calc(max(12px, env(safe-area-inset-bottom)) + 44px); z-index: 2; box-sizing: border-box; padding: 8px 12px; border-radius: 12px; background: rgba(0,0,0,.7); color: #cfcabb; font: 500 13px/1.3 Barlow, sans-serif; text-align: center; transition: opacity .6s; pointer-events: none; }
`;
  document.head.append(s);
}

/** Grundkarte finden: erstes SVG mit viewBox und Breite (Karten-Koordinaten → Seiten-Pixel). */
function grundSvg(r) {
  let best = null;   // das größte SVG mit viewBox außerhalb der festen Teile (Knöpfe, Legenden)
  for (const s of r.querySelectorAll('svg[viewBox]')) {
    if (s.closest('[data-fest], [data-vollbild]')) continue;
    const vb = (s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), w = parseFloat(s.getAttribute('width'));
    if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && w > 0 && (!best || w > best.w)) best = { s, w, x0: vb[0], y0: vb[1], vw: vb[2], vh: vb[3], sc: w / vb[2] };
  }
  return best && best.w >= 100 ? best : null;
}
/** Fläche aller Bilder (Luftbild, Tiefe …) in Karten-Koordinaten. */
function bildFlaeche(svg, g) {
  let a = null;
  svg.querySelectorAll('image, rect:not([data-see])').forEach(e => {
    const x = parseFloat(e.getAttribute('x')) || 0, y = parseFloat(e.getAttribute('y')) || 0, w = parseFloat(e.getAttribute('width')), h = parseFloat(e.getAttribute('height'));
    if (!(w > 0 && h > 0) || String(e.getAttribute('width')).includes('%')) return;
    a = a ? { x1: Math.min(a.x1, x), y1: Math.min(a.y1, y), x2: Math.max(a.x2, x + w), y2: Math.max(a.y2, y + h) } : { x1: x, y1: y, x2: x + w, y2: y + h };
  });
  return a || { x1: g.x0, y1: g.y0, x2: g.x0 + g.vw, y2: g.y0 + g.vh };
}

/** Kopie der Karte bauen (ohne feste Teile), Grundkarte auf das ganze Bild erweitert. Gibt Welt-Element und Fläche in Seiten-Pixeln. */
function kopie(r) {
  const W = r.offsetWidth, H = r.offsetHeight;
  const welt = document.createElement('div'); welt.className = 'vk-welt';
  welt.style.width = W + 'px'; welt.style.height = H + 'px';
  const g = grundSvg(r);
  let flaeche = { x: 0, y: 0, w: W, h: H }, seeFlaeche = null;
  [...r.children].forEach(k => {
    if (k.matches('[data-fest], [data-vollbild]')) return;
    const c = k.cloneNode(true);
    c.querySelectorAll('[data-fest], [data-vollbild]').forEach(x => x.remove());
    welt.append(c);
  });
  if (g) {
    // dieselbe Grundkarte in der Kopie finden (gleiche Reihenfolge)
    const alle = [...r.querySelectorAll('svg[viewBox]')].filter(x => !x.closest('[data-fest], [data-vollbild]')), i = alle.indexOf(g.s), neu = [...welt.querySelectorAll('svg[viewBox]')][i];
    if (neu) {
      const a = bildFlaeche(g.s, g);
      const px = (a.x1 - g.x0) * g.sc, py = (a.y1 - g.y0) * g.sc, pw = (a.x2 - a.x1) * g.sc, ph = (a.y2 - a.y1) * g.sc;
      neu.setAttribute('viewBox', `${a.x1} ${a.y1} ${a.x2 - a.x1} ${a.y2 - a.y1}`);
      neu.setAttribute('width', pw); neu.setAttribute('height', ph);
      neu.style.position = 'absolute'; neu.style.left = px + 'px'; neu.style.top = py + 'px';
      // Das Element um die Grundkarte darf nichts abschneiden
      for (let e = neu.parentElement; e && e !== welt; e = e.parentElement) e.style.overflow = 'visible';
      flaeche = { x: px, y: py, w: pw, h: ph };   // ganzes Luftbild = Fläche zum Zoomen und Schieben
      const see = g.s.querySelector('rect[data-see]');
      if (see) {   // Umriss des Sees: Startansicht zeigt den See bildfüllend (quer wie hochkant)
        const sx = parseFloat(see.getAttribute('x')), sy = parseFloat(see.getAttribute('y')), sw = parseFloat(see.getAttribute('width')), sh = parseFloat(see.getAttribute('height'));
        if ([sx, sy, sw, sh].every(Number.isFinite) && sw > 0 && sh > 0) seeFlaeche = { x: (sx - g.x0) * g.sc, y: (sy - g.y0) * g.sc, w: sw * g.sc, h: sh * g.sc };
      }
    }
  }
  return { welt, flaeche, see: seeFlaeche || flaeche, W, H };
}

function oeffnen(r) {
  if (!r || offen) return;
  stil();
  const meta = document.querySelector('meta[name=viewport]'), metaAlt = meta ? meta.getAttribute('content') : null;
  const scrollY = window.scrollY;
  const box = document.createElement('div'); box.className = 'vollkarte'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Karte im Vollbild');
  const leiste = document.createElement('div'); leiste.className = 'vk-leiste';
  const unten = document.createElement('div'); unten.className = 'vk-unten';
  // Seiten mit data-vollbild-tippen (Spot, Ruten planen): im Vollbild Punkte setzen und Rute/Modus wählen
  const tippbar = r.hasAttribute('data-vollbild-tippen'), seite = r.closest('[data-seite]') || document;
  if (tippbar) box.classList.add('vk-tippbar');
  const tipp = document.createElement('div'); tipp.className = 'vk-tipp'; tipp.textContent = tippbar ? 'Tippen: setzen · zwei Finger: zoomen · ein Finger: schieben' : 'Zwei Finger: zoomen · ein Finger: schieben · doppelt tippen: ganzer See';
  box.append(leiste, unten, tipp);
  const z = { s: 1, tx: 0, ty: 0 };
  let teil = null, fit = 1;
  let quer = true;

  const zeigen = () => { if (teil) { teil.welt.style.transform = `translate(${z.tx}px, ${z.ty}px) scale(${z.s})`; teil.welt.style.setProperty('--pin', String(1 / z.s)); } };
  const grenzen = () => {
    const f = teil.flaeche, VW = box.clientWidth, VH = box.clientHeight;
    z.s = Math.max(fit, Math.min(fit * MAX * 2, z.s));
    const bw = f.w * z.s, bh = f.h * z.s;
    const minX = bw < VW ? (VW - bw) / 2 - f.x * z.s : VW - (f.x + f.w) * z.s, maxX = bw < VW ? minX : -f.x * z.s;
    const minY = bh < VH ? (VH - bh) / 2 - f.y * z.s : VH - (f.y + f.h) * z.s, maxY = bh < VH ? minY : -f.y * z.s;
    z.tx = Math.min(maxX, Math.max(minX, z.tx)); z.ty = Math.min(maxY, Math.max(minY, z.ty));
  };
  const ganz = () => {   // ganzer See passend in den Bildschirm (ohne Umriss: das ganze Luftbild)
    const f = teil.flaeche, e = teil.see, VW = box.clientWidth, VH = box.clientHeight, rand = 0.06;
    fit = Math.min(VW / f.w, VH / f.h);                                            // kleinste Stufe: ganzes Luftbild
    z.s = Math.max(fit, Math.min(VW / (e.w * (1 + 2 * rand)), VH / (e.h * (1 + 2 * rand))));
    z.tx = VW / 2 - (e.x + e.w / 2) * z.s; z.ty = VH / 2 - (e.y + e.h / 2) * z.s; grenzen(); zeigen();
  };
  const aufbauen = (behalten) => {
    const alt = teil;
    teil = kopie(r);
    if (alt) alt.welt.replaceWith(teil.welt); else box.prepend(teil.welt);
    // Umschalter (Luftbild / Tiefe / Hot Spots) und Legenden der Seite
    leiste.replaceChildren();
    const um = r.querySelector(':scope > [data-fest="umschalter"]');
    if (um) {
      const a = document.createElement('div'); a.className = 'vk-ansicht'; a.setAttribute('role', 'group'); a.setAttribute('aria-label', 'Kartenansicht');
      [...um.querySelectorAll('button')].forEach((b, i) => {
        const k = document.createElement('button'); k.type = 'button'; k.textContent = b.textContent.trim();
        const an = /#00FF5E|rgb\(0, 255, 94\)/i.test(b.getAttribute('style') || '') || getComputedStyle(b).backgroundColor === 'rgb(0, 255, 94)';
        k.setAttribute('aria-pressed', an ? 'true' : 'false');
        k.addEventListener('click', () => { const orig = r.querySelectorAll(':scope > [data-fest="umschalter"] button')[i]; if (orig) orig.click(); setTimeout(() => aufbauen(true), 80); });
        a.append(k);
      });
      leiste.append(a);
    }
    const wahl = tippbar ? seite.querySelector('[data-vk-wahl]') : null;
    if (wahl) {
      const a = document.createElement('div'); a.className = 'vk-ansicht vk-wahl'; a.setAttribute('role', 'group'); a.setAttribute('aria-label', wahl.getAttribute('aria-label') || 'Auswahl');
      [...wahl.querySelectorAll('button')].forEach((b, i) => {
        const k = document.createElement('button'); k.type = 'button'; k.textContent = b.textContent.trim();
        if (b.getAttribute('aria-label')) k.setAttribute('aria-label', b.getAttribute('aria-label'));
        k.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'true' : 'false');
        k.addEventListener('click', () => { const orig = seite.querySelectorAll('[data-vk-wahl] button')[i]; if (orig) orig.click(); setTimeout(() => aufbauen(true), 80); });
        a.append(k);
      });
      leiste.prepend(a);
    }
    const drehen = document.createElement('button'); drehen.type = 'button'; drehen.className = 'vk-knopf'; drehen.textContent = quer ? 'Hochkant' : 'Quer';
    drehen.setAttribute('aria-label', quer ? 'Karte hochkant zeigen' : 'Karte quer zeigen');
    drehen.addEventListener('click', () => { quer = !quer; ausrichten(); aufbauen(false); });
    const zu = document.createElement('button'); zu.type = 'button'; zu.className = 'vk-knopf'; zu.setAttribute('aria-label', 'Vollbild schließen');
    zu.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    zu.addEventListener('click', schliessen);
    if (screen.orientation && screen.orientation.lock) leiste.append(drehen);
    leiste.append(zu);
    unten.replaceChildren(...[...r.querySelectorAll(':scope > [data-fest="legende"], :scope > [data-fest="hotlegende"]')].map(l => l.cloneNode(true)));
    if (behalten) { grenzen(); zeigen(); } else requestAnimationFrame(ganz);
  };
  const ausrichten = () => {
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock(quer ? 'landscape' : 'portrait').catch(() => {}); } catch (e) { /* nicht überall erlaubt */ }
  };

  // Gesten: zwei Finger zoomen, ein Finger schieben, doppelt tippen = ganzer See
  let g = null, letzterTipp = 0;
  const mitte = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
  const abst = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
  box.addEventListener('touchstart', ev => {
    if (ev.target.closest('button')) return;
    if (ev.touches.length === 2) { const m = mitte(ev.touches[0], ev.touches[1]); g = { art: 2, m0: m, d0: abst(ev.touches[0], ev.touches[1]), z0: Object.assign({}, z) }; }
    else if (ev.touches.length === 1) {
      const t = ev.touches[0], jetzt = Date.now();
      if (jetzt - letzterTipp < 300) { letzterTipp = 0; ruhe(); clearTimeout(warte); if (Math.abs(z.s - seeStufe()) > 0.05 * z.s) ganz(); else zoomUm(t.clientX, t.clientY, z.s * 2.5); g = null; return; }
      letzterTipp = jetzt; g = { art: 1, p0: { x: t.clientX, y: t.clientY }, z0: Object.assign({}, z) };
    }
    tipp.style.opacity = '0';
  }, { passive: true });
  box.addEventListener('touchmove', ev => {
    if (!g) return; ev.preventDefault();
    if (g.art === 2 && ev.touches.length === 2) {
      ruhe();
      const m = mitte(ev.touches[0], ev.touches[1]), s = g.z0.s * abst(ev.touches[0], ev.touches[1]) / g.d0;
      const cx = (g.m0.x - g.z0.tx) / g.z0.s, cy = (g.m0.y - g.z0.ty) / g.z0.s;     // Weltpunkt unter der Anfangsmitte
      z.s = s; grenzen(); z.tx = m.x - z.s * cx; z.ty = m.y - z.s * cy; grenzen(); zeigen();
    } else if (g.art === 1 && ev.touches.length === 1) {
      const t = ev.touches[0]; if (Math.hypot(t.clientX - g.p0.x, t.clientY - g.p0.y) > 6) ruhe(); z.tx = g.z0.tx + t.clientX - g.p0.x; z.ty = g.z0.ty + t.clientY - g.p0.y; grenzen(); zeigen();
    }
  }, { passive: false });
  box.addEventListener('touchend', ev => { if (ev.touches.length === 0) g = null; else if (ev.touches.length === 1 && g && g.art === 2) { const t = ev.touches[0]; g = { art: 1, p0: { x: t.clientX, y: t.clientY }, z0: Object.assign({}, z) }; } }, { passive: true });
  const seeStufe = () => { const e = teil.see, VW = box.clientWidth, VH = box.clientHeight; return Math.max(fit, Math.min(VW / (e.w * 1.12), VH / (e.h * 1.12))); };
  const zoomUm = (x, y, s) => { const cx = (x - z.tx) / z.s, cy = (y - z.ty) / z.s; z.s = s; grenzen(); z.tx = x - z.s * cx; z.ty = y - z.s * cy; grenzen(); zeigen(); };
  box.addEventListener('wheel', ev => { ev.preventDefault(); zoomUm(ev.clientX, ev.clientY, z.s * Math.exp(-ev.deltaY / 300)); }, { passive: false });
  // Einfach tippen = Punkt setzen (kurz gewartet, ob ein Doppeltipp kommt). Der Tipp geht an die Karte der Seite –
  // gleiche Umrechnung, gleiches Einrasten wie dort, nur feiner (Maßstab des Vollbilds).
  let warte = null, ruhigAb = 0;
  function ruhe() { ruhigAb = Date.now() + 400; }
  const zeigeTipp = text => { tipp.textContent = text; tipp.style.opacity = '1'; clearTimeout(zeigeTipp.t); zeigeTipp.t = setTimeout(() => { tipp.style.opacity = '0'; }, 2200); };
  const setzen = (x, y) => {
    if (!r.isConnected) return;
    const wx = (x - z.tx) / z.s, wy = (y - z.ty) / z.s;                         // Weltpunkt = Punkt im Kartenrahmen der Seite
    if (wx < 0 || wy < 0 || wx > r.clientWidth || wy > r.clientHeight) { zeigeTipp('Außerhalb der Karte – näher am See tippen'); return; }
    const b = r.getBoundingClientRect(), f = b.width / (r.offsetWidth || 1);
    const cx = b.left + (r.clientLeft + wx) * f, cy = b.top + (r.clientTop + wy) * f;
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy });
    Object.defineProperty(e, 'clientX', { value: cx }); Object.defineProperty(e, 'clientY', { value: cy });   // ohne Runden auf ganze Pixel
    e.massstab = z.s * f;                                                    // Einrasten an Spots in Bildschirm-Pixeln des Vollbilds
    r.dispatchEvent(e);
    setTimeout(() => aufbauen(true), 80);
  };
  box.addEventListener('click', ev => {
    if (!tippbar || ev.target.closest('button') || Date.now() < ruhigAb) return;
    const x = ev.clientX, y = ev.clientY; clearTimeout(warte);
    warte = setTimeout(() => { warte = null; setzen(x, y); }, 280);
  });
  box.addEventListener('dblclick', ev => { clearTimeout(warte); ruhe(); if (ev.target.closest('button')) return; if (Math.abs(z.s - seeStufe()) > 0.05 * z.s) ganz(); else zoomUm(ev.clientX, ev.clientY, z.s * 2.5); });

  const neuMessen = () => { if (teil) setTimeout(ganz, 120); };
  const vollAus = () => { if (!document.fullscreenElement) schliessen(); };
  function schliessen() {
    if (!offen) return;
    offen = null;
    window.removeEventListener('resize', neuMessen); document.removeEventListener('fullscreenchange', vollAus); window.removeEventListener('hashchange', schliessen);
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* egal */ }
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    if (meta && metaAlt != null) meta.setAttribute('content', metaAlt);
    box.remove();
    setTimeout(() => window.scrollTo(0, scrollY), 60);
  }
  offen = { schliessen };
  // Im Vollbild normale Bildschirm-Breite (sonst wäre quer alles riesig), danach zurück
  if (meta) meta.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
  document.body.append(box);
  aufbauen(false);
  window.addEventListener('resize', neuMessen); window.addEventListener('hashchange', schliessen);
  const vb = box.requestFullscreen ? box.requestFullscreen({ navigationUI: 'hide' }) : null;
  if (vb && vb.then) vb.then(() => { document.addEventListener('fullscreenchange', vollAus); ausrichten(); neuMessen(); }).catch(() => { /* ohne Vollbild: Fläche füllt trotzdem den Bildschirm */ });
  setTimeout(() => { tipp.style.opacity = '0'; }, 3500);
}

/** Für Prüfungen. */
export const vollbildOffen = () => !!offen;
export function vollbildZu() { if (offen) offen.schliessen(); }

// Knopf in jeder Kartenfläche (Erfassungs-Phase: die Karte selbst soll den Tipp nicht als „Punkt setzen“ sehen)
document.addEventListener('click', ev => {
  const k = ev.target.closest && ev.target.closest('[data-vollbild]');
  if (!k) return;
  ev.preventDefault(); ev.stopPropagation();
  oeffnen(k.closest('[data-zoomrahmen]'));
}, true);
