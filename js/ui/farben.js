// Helle Farben „Sand“ (20.12.2026): Die Seiten sind dunkel gezeichnet (Entwurf). Für die helle Fassung färbt dieses Modul
// jedes Element nach dem Zeichnen um – je nach Rolle der Farbe (Grund, Karte, Rand, Schrift, Akzent) und nach dem Untergrund,
// auf dem es steht. Karten (Luftbild) und alles mit data-dunkel bleiben, wie sie sind. Umschalter: „Mehr“ → Farben.
// Dieselbe Datei läuft im Entwurf (project/farben.js) – deshalb kein import/export; die App bindet sie als Skript ein.
(function () {
  const SCHLUESSEL = 'krisiu-farbe';
  const P = { bg: '#f4f1e8', karte: '#ffffff', karte2: '#ebe7da', rand: '#cfc9b8', text: '#171717', leise: '#5f5b50', leise2: '#47443b', akzent: '#0a8f3c', blass: '#b9b4a4' };
  // Ohne gespeicherte Wahl: hell. Nur die automatischen Tests (navigator.webdriver) starten dunkel – sie prüfen die Seiten so, wie sie gezeichnet sind.
  const lesen = () => {
    let v = null; try { v = localStorage.getItem(SCHLUESSEL); } catch (e) { /* privat */ }
    return v === 'hell' || v === 'dunkel' ? v : (navigator.webdriver ? 'dunkel' : 'hell');
  };

  // Flächen und Ränder
  const FLAECHE = { '#000000': P.bg, '#000': P.bg, '#050505': P.bg, '#0c0c0c': P.karte, '#101010': P.karte, '#141414': P.karte, '#1b1b1b': P.karte2, '#1c1c1c': P.karte2, '#1d1d1d': P.karte2,
    '#2e2e2e': P.rand, '#444444': P.rand, '#444': P.rand, '#4a4a4a': P.rand, '#5a5a5a': P.blass, '#6e6a60': P.blass, '#8a867c': P.leise, '#a39f93': P.leise, '#cfcabb': P.leise2,
    '#00ff5e': P.akzent, '#ece8dc': P.text, '#f4f1e8': P.text,
    '#333333': '#ffffff', '#161616': '#f3f0e6', '#0b0b0b': '#e6e1d2',            // dunkler Knopf (Verlauf) → heller Knopf
    '#1c2a22': '#edf7ee', '#0c1410': '#e3f1e5', '#050807': '#d9ebdc', '#0f2a18': '#e3f3e6', '#0f6b33': '#0a8f3c', '#14b04f': '#0a8f3c',   // Krisiu-Karten
    '#6c6c6c': '#d9d4c4', '#8c8c8c': '#fffdf5', '#0a0a0a': '#e7e3d6',
    '#1f1f1f': '#b9b29c',                                                         // Unterkante der Tasten (Start)
    '#10243a': '#dfeaf6', '#2e2112': '#f0e4d3', '#3a2010': '#fbe6d2', '#2b2117': '#ead9c0' };            // Füllung der Gruppen-Symbole: Blau, Braun, Orange
  // Schrift und Linien auf (vorher) dunklem Grund
  const SCHRIFT = { '#ece8dc': P.text, '#f4f1e8': P.text, '#ffffff': P.text, '#fff': P.text, '#cfcabb': P.leise2, '#a39f93': P.leise, '#8f8b80': P.leise, '#8a867c': P.leise, '#6e6a60': P.leise, '#6f7a70': P.leise,
    '#5a5a5a': '#857f6e', '#444444': P.rand, '#2e2e2e': P.rand, '#00ff5e': P.akzent, '#7ee0a0': '#1c7a44', '#d8d8cc': P.leise2,
    '#ffd21e': '#9a6b00', '#ffd23f': '#9a6b00', '#ffe14d': '#9a6b00', '#f5c518': '#9a6b00', '#3be0ff': '#0b6f8a', '#5ce1e6': '#0b6f8a', '#7ee0ff': '#0b6f8a', '#3b9eff': '#1463c2', '#4da3ff': '#1463c2', '#6fb4ff': '#1463c2', '#6ec6ff': '#1463c2', '#9fd3ff': '#1463c2', '#8ec9ff': '#1463c2', '#4696ff': '#1463c2',
    '#ff8a8a': '#c21f1f', '#ff1e1e': '#d81414', '#ff2a2a': '#d81414', '#ffc21e': '#c98a00', '#22d85f': '#0a8f3c', '#ff8a3d': '#c2560a', '#c792ff': '#7a3fc0', '#ff5fa2': '#c2246a', '#9dff7a': '#3d8a1c', '#d9a066': '#8a5a22' };
  const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
  const tausch = (v, m) => v.replace(HEX, c => m[c.toLowerCase()] || c);
  const dunkelFlaeche = v => v.replace(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(0?\.[5-9]\d*|1)\s*\)/g, (m, r, g, b, al) => (Math.max(+r, +g, +b) < 60 && Math.max(+r, +g, +b) > 0) ? 'rgba(255,255,255,' + al + ')' : m);
  const schatten = v => v.replace(/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*([0-9.]+)\s*\)/g, (_, a) => 'rgba(0,0,0,' + Math.round(Number(a) * 22) / 100 + ')').replace(/rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([0-9.]+)\s*\)/g, 'rgba(255,255,255,0)');

  /** Untergrund aus dem ursprünglichen (dunklen) Stil: dunkel · akzent (Grün) · um (helle Fläche, wird dunkel) · bunt (bleibt) · '' (keiner). */
  function art(bg) {
    if (!bg) return '';
    const v = bg.toLowerCase();
    if (/transparent|none/.test(v) && !HEX.test(v)) { HEX.lastIndex = 0; return ''; }
    HEX.lastIndex = 0;
    const f = v.match(HEX) || [];
    if (!f.length) return /rgba\(\s*\d{1,2}\s*,\s*\d{1,2}\s*,\s*\d{1,2}\s*,\s*0?\.[5-9]/.test(v) ? 'dunkel' : '';
    if (/gradient/.test(v)) return f.every(c => ['#333333', '#161616', '#0b0b0b', '#1c2a22', '#0c1410', '#050807'].includes(c)) ? 'dunkel' : 'bunt';
    const c = f[0];
    if (c === '#00ff5e') return 'akzent';
    if (c === '#ece8dc' || c === '#f4f1e8' || c === '#ffffff' || c === '#fff') return 'um';
    const n = c.length === 4 ? c.slice(1).split('').map(x => parseInt(x + x, 16)) : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const max = Math.max(...n), min = Math.min(...n);
    if (max - min < 40 || max < 60) return max < 150 ? 'dunkel' : 'um';   // grau oder sehr dunkel (z. B. dunkelgrüne Karte)
    return 'bunt';
  }
  const URS = new WeakMap();   // Element → { style, fill, stroke, stop } wie von der Seite gesetzt, und das zuletzt Geschriebene
  const teile = st => st.split(';').map(d => { const i = d.indexOf(':'); return i < 0 ? null : [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1)]; }).filter(Boolean);
  function eigenerGrund(el) {
    const u = URS.get(el), st = u && u.style != null ? u.style : (el.getAttribute && el.getAttribute('style')) || '';
    let bg = '';
    teile(st).forEach(([p, v]) => { if (p === 'background' || p === 'background-color' || p === 'background-image') bg = v; });
    return art(bg);
  }
  function grund(el) {   // Untergrund, auf dem das Element steht
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) { const a = eigenerGrund(p); if (a) return a; }
    return 'dunkel';
  }
  function schriftFarbe(v, g) {
    const c = (v.match(HEX) || [''])[0].toLowerCase(); HEX.lastIndex = 0;
    if (g === 'akzent' || g === 'um') return (c === '#000000' || c === '#000' || c === '#002b10') ? v.replace(HEX, '#ffffff') : v;
    if (g === 'bunt') return v;
    if (c === '#000000' || c === '#000' || c === '#002b10') return v.replace(HEX, P.text);   // dunkle Schrift auf (jetzt) hellem Grund bleibt dunkel
    return tausch(v, SCHRIFT);
  }
  function stilNeu(st, el) {
    const g = grund(el), eg = eigenerGrund(el), aus = [];
    const kreis = /background:\s*#2e2e2e/i.test(st) && /color:\s*#00ff5e/i.test(st);   // Krisius „K“: weißer Grund, damit das grüne K lesbar ist
    teile(st).forEach(([p, v]) => {
      let w = v;
      if (p === 'color' || p === 'caret-color' || p === '-webkit-text-fill-color') w = schriftFarbe(v, g);
      else if (p === 'text-shadow') w = g === 'dunkel' ? ' none' : v;
      else if (p === 'background' || p === 'background-color' || p === 'background-image') w = kreis ? ' #ffffff' : eg === 'bunt' ? v : tausch(schatten(dunkelFlaeche(v)), FLAECHE);
      else if (p === 'box-shadow') w = schatten(tausch(v, FLAECHE));
      else if (p.startsWith('border') || p === 'outline') w = eg === 'bunt' ? v : tausch(v, FLAECHE);
      aus.push(p + ':' + w);
    });
    return aus.join(';');
  }
  function attrNeu(n, v, el) {
    const g = grund(el);
    if (el.getAttribute('paint-order') && n === 'stroke') return tausch(v, FLAECHE);   // Umriss um Schrift: Farbe des Grundes
    if (g === 'akzent' || g === 'um') return /^#0{3,6}$|^#002b10$/i.test(v) ? '#ffffff' : v;
    if (g === 'bunt') return v;
    if (/^#0{3,6}$/i.test(v)) return n === 'fill' ? P.bg : P.text;   // schwarze Fläche = Grund, schwarze Linie = Schrift
    return SCHRIFT[v.toLowerCase()] || FLAECHE[v.toLowerCase()] || v;
  }
  // Kopf-Fotos: Was auf dem Foto steht, bleibt hell beschriftet; unten läuft das Foto in den hellen Grund aus (CSS .foto-hell).
  const MASS = new Map();   // Bild-Adresse → Höhe/Breite
  function fotoUnten(el) {
    const seite = el.closest('[data-dc], x-dc, [data-seite], #app') || document.body;
    const f = seite.matches('.hg') ? seite : seite.querySelector('.hg, .held'); if (!f) return null;
    const cs = getComputedStyle(f), bild = cs.backgroundImage;
    if (!bild || bild === 'none') return null;
    const r = f.getBoundingClientRect();
    if (f.classList.contains('held')) return { oben: r.top, h: r.height, f };
    if (/cover/.test(cs.backgroundSize)) return { oben: r.top, h: 1e6, f, ganz: true };
    const url = (bild.match(/url\(["']?([^"')]+)/) || [])[1]; if (!url) return null;
    if (!MASS.has(url)) {
      MASS.set(url, 0);
      const im = new Image(); im.onload = () => { MASS.set(url, im.naturalHeight / im.naturalWidth); if (f.isConnected) baum(f); }; im.src = url;
    }
    const k = MASS.get(url); if (!k) return { oben: r.top, h: r.width * 0.615, f };
    return { oben: r.top, h: r.width * k, f };
  }
  function aufFoto(el) {
    const b = fotoUnten(el); if (!b) return false;
    if (b.ganz) return true;
    if (el === b.f) { if (!b.f.classList.contains('held')) { const h = Math.round(b.h) + 'px'; if (!b.f.classList.contains('foto-hell')) b.f.classList.add('foto-hell'); const w = document.documentElement; if (w.style.getPropertyValue('--foto') !== h) w.style.setProperty('--foto', h); /* nicht am Element selbst: dessen Stil wird umgefärbt */ } return false; }
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return false;
    return (r.top + r.bottom) / 2 < b.oben + b.h * 0.7;
  }
  const HELLGESETZT = new WeakSet();   // Elemente auf dem Foto, denen die helle Schrift mitgegeben wurde
  function erbtHell(el) {
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (HELLGESETZT.has(p)) return true;
      const u = URS.get(p), st = (u && u.style) || '';
      if (/(^|;)\s*color\s*:/.test(st)) return false;
    }
    return false;
  }
  const NAMEN = ['style', 'fill', 'stroke', 'stop-color'];
  // Bleibt dunkel: Karten, Großansichten und Seiten, die ganz auf einem Bild liegen (Wetter-Hintergrund, Sperrbildschirm)
  const DUNKEL = '[data-zoomrahmen], [data-dunkel], .verlauf-gross, .vollkarte, [data-vollkarte], :has(> canvas[style*="z-index: -1"]), :has(> img[style*="height: 844px"])';
  // Nur die Seiten selbst (App: #app; Entwurf: x-dc) – nie die Umgebung, in der sie stehen. Karten und Großansichten bleiben dunkel.
  function bleibt(el) { return !el.closest || !el.closest('#app, x-dc, [data-dc]') || !!el.closest(DUNKEL); }
  function faerbe(el) {
    if (el.nodeType !== 1 || bleibt(el)) return;
    let u = URS.get(el); if (!u) { u = { neu: {} }; URS.set(el, u); }
    if (aufFoto(el)) {   // steht auf dem Foto: so lassen, wie gezeichnet
      NAMEN.forEach(n => {
        const v = el.getAttribute(n); if (v == null) return;
        if (v !== u.neu[n]) u[n] = v;
        let w = u[n];
        if (n === 'style') {
          // Schrift ohne eigene Farbe erbt sonst die dunkle Schrift der Seite; der schwarze Auslauf unter dem Foto wird hell
          if (!/(^|;)\s*color\s*:/.test(w)) { w += ';color:#ece8dc'; HELLGESETZT.add(el); }
          if (/linear-gradient/.test(w) && /#000000 100%/.test(w)) w = w.replace(/linear-gradient\([^;]*#000000 100%\)/, 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 28%, rgba(244,241,232,0) 48%, rgba(244,241,232,0.92) 70%, #f4f1e8 100%)');
        }
        u.neu[n] = w;
        if (v !== w) el.setAttribute(n, w);
      });
      return;
    }
    NAMEN.forEach(n => {
      const v = el.getAttribute(n);
      if (v == null) { delete u[n]; return; }
      if (v !== u.neu[n]) u[n] = v;   // von der Seite neu gesetzt → das ist jetzt das Original
    });
    HELLGESETZT.delete(el);
    if (u.style == null && el.tagName && !el.closest('svg') && erbtHell(el)) u.style = '';   // unter dem Foto, erbt aber die helle Schrift von oben
    NAMEN.forEach(n => {
      if (u[n] == null) return;
      let w = n === 'style' ? stilNeu(u[n], el) : (u[n][0] === '#' ? attrNeu(n, u[n], el) : u[n]);
      if (n === 'style' && !/(^|;)\s*color\s*:/.test(u[n]) && erbtHell(el)) w += (w ? ';' : '') + 'color:' + P.text;
      u.neu[n] = w;
      if (el.getAttribute(n) !== w) el.setAttribute(n, w);
    });
  }
  function baum(el) { if (el.nodeType !== 1) return; faerbe(el); el.querySelectorAll('*').forEach(faerbe); }

  let wache = null;
  function an() {
    document.documentElement.setAttribute('data-farbe', 'hell');
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', P.bg);
    if (wache || !document.body) return;
    const css = document.createElement('style');   // Foto läuft unten in den hellen Grund aus
    css.textContent = 'html[data-farbe="hell"] input[type=range]{accent-color:#0a8f3c}html[data-farbe="hell"] x-dc a:not([style*="color"]){color:#171717}.foto-hell{isolation:isolate}.foto-hell::before{content:"";position:absolute;left:0;right:0;top:calc(var(--foto,240px)*0.5);height:calc(var(--foto,240px)*0.5 + 2px);background:linear-gradient(to bottom,rgba(244,241,232,0) 0%,rgba(244,241,232,0.85) 60%,#f4f1e8 100%);z-index:-1;pointer-events:none}';
    document.head.append(css);
    baum(document.body);
    wache = new MutationObserver(liste => {
      const neu = new Set();
      liste.forEach(x => { if (x.type === 'childList') x.addedNodes.forEach(k => neu.add(k)); else neu.add(x.target); });
      neu.forEach(k => { if (k.isConnected) baum(k); });
    });
    wache.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: NAMEN });
  }
  const start = () => { if (lesen() === 'hell') an(); else document.documentElement.setAttribute('data-farbe', 'dunkel'); };
  window.krisiuFarbe = { lesen, setzen: v => { try { localStorage.setItem(SCHLUESSEL, v === 'dunkel' ? 'dunkel' : 'hell'); } catch (e) { /* privat */ } location.reload(); } };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
