// Lebender Kopf der Ansitz-Seite: Uhr-Ring, Himmel im Foto, Zähler, Wetter-Zeile, Fang-Moment – und Krisius Satz, der sich tippt.
// Reine Funktionen ohne Zugriff auf Daten: Die Seite reicht den Zustand z herein. Dieselben Zeilen stehen im Entwurf (Ansitz.dc.html).
// Quelle: vorschlag/ansitz_live.js, eingebaut von vorschlag/ansitz_einbau.py – dort ändern, nicht hier.
//
// z = { jetzt, start (ms), see (Name),
//       auf, unter (Sonnenauf- und -untergang des heutigen Tages, ms; ohne Lage: null),
//       mond: { phase, illum } | null, fw: 'regen2' | 'schnee1' | 'nebel' | 'bedeckt' | 'wolkig' | 'gewitter' | … (wie auf dem Start),
//       fenster: [[von, bis], …] (Beißfenster heute, ms), ev: [{ ts, art: 'fang' | 'fehl' | 'beob', neu }] (letzte 24 Stunden),
//       fische, bisse, letzterBiss (ms | null),
//       wx: { temp, hpa, trend: 'fall' | 'steig' | 'stabil' | '', windName, windDeg, windKmh } | null, wxText,
//       feier: { art: 'fang' | 'fehl', text, ab (ms) } | null }
const alP = n => String(Math.floor(n)).padStart(2, '0');
const alCl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const alEsc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Dauer als 2:05 – die Stunden dürfen über 24 gehen. */
export const alDauer = ms => { const m = Math.max(0, Math.floor(ms / 60000)); return Math.floor(m / 60) + ':' + alP(m % 60); };
export const alUhr = ms => { const d = new Date(ms); return alP(d.getHours()) + ':' + alP(d.getMinutes()); };
const alMin = ms => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };   // Minuten seit Mitternacht
// Der Ring ist ein 24-Stunden-Zifferblatt: 12 Uhr oben, Mitternacht unten.
const alPt = (m, r) => { const w = (m - 720) / 4 * Math.PI / 180; return [(100 + r * Math.sin(w)).toFixed(2), (100 - r * Math.cos(w)).toFixed(2)]; };
const alBogen = (m1, m2, r) => { const a = alPt(m1, r), b = alPt(m2, r); return 'M' + a[0] + ' ' + a[1] + 'A' + r + ' ' + r + ' 0 ' + ((((m2 - m1) % 1440) + 1440) % 1440 > 720 ? 1 : 0) + ' 1 ' + b[0] + ' ' + b[1]; };
const AL_FARBE = { fang: '#00e855', fehl: '#ffb341', beob: '#4da3ff' };
const AL_TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const alVoll = z => z.jetzt - z.start >= 86340000;   // ab 24 Stunden ist der Ring rundum grün
const alFeier = z => (z.feier && z.jetzt - z.feier.ab < 4500 ? z.feier : null);   // Fang-Moment: viereinhalb Sekunden

function alRing(z) {
  const j = alMin(z.jetzt), f = alFeier(z), alt = f ? Math.max(0, (z.jetzt - f.ab) / 1000) : 0, sek = Math.floor((z.jetzt - z.start) / 1000) % 60;
  let s = '<svg class="al-ring" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="rgba(10,14,12,0.80)"/>';
  if (f) (f.art === 'fang' ? [0, 0.4, 0.8] : [0]).forEach(d => { s += '<circle class="al-puls" cx="100" cy="100" r="98" fill="none" stroke="' + (f.art === 'fang' ? '#00FF5E' : '#ffb341') + '" stroke-width="5" style="animation-delay:' + (d - alt).toFixed(2) + 's"/>'; });
  s += '<circle cx="100" cy="100" r="80" fill="none" stroke="#2a332d" stroke-width="11"/>';
  if (z.auf && z.unter) s += '<path d="' + alBogen(alMin(z.auf), alMin(z.unter), 80) + '" fill="none" stroke="rgba(255,214,120,0.30)" stroke-width="11"/>';
  (z.fenster || []).forEach(w => { s += '<path class="al-fen' + (z.jetzt >= w[0] && z.jetzt < w[1] ? ' an' : '') + '" d="' + alBogen(alMin(w[0]), alMin(w[1]) || 1439.9, 92.5) + '" fill="none" stroke="#00FF5E" stroke-width="3" stroke-linecap="round"/>'; });
  for (let h = 0; h < 24; h += 3) { const a = alPt(h * 60, 70), b = alPt(h * 60, 66.5); s += '<path d="M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1] + '" stroke="#7b776c" stroke-width="1.4"/>'; }
  s += '<text x="100" y="62" text-anchor="middle" class="al-t9">12</text><text x="100" y="148" text-anchor="middle" class="al-t9">0</text>';
  s += alVoll(z) ? '<circle class="al-bogen" cx="100" cy="100" r="80" fill="none" stroke="#00e855" stroke-width="11"/>'
    : '<path class="al-bogen" d="' + alBogen(alMin(z.start), j, 80) + '" fill="none" stroke="#00e855" stroke-width="11" stroke-linecap="round"/>';
  s += '<g class="al-sek" style="animation-delay:-' + sek + 's"><circle cx="100" cy="28" r="2.6" fill="#f4f1e8"/></g>';
  (z.ev || []).forEach(e => { const p = alPt(alMin(e.ts), 80); s += '<circle class="al-ev' + (e.neu && f ? ' al-pop' : '') + '" cx="' + p[0] + '" cy="' + p[1] + '" r="6.5" fill="' + (AL_FARBE[e.art] || AL_FARBE.beob) + '" stroke="#0c100e" stroke-width="2" style="transform-origin:' + p[0] + 'px ' + p[1] + 'px"/>'; });
  const n = alPt(j, 80);
  s += '<circle class="al-jh" cx="' + n[0] + '" cy="' + n[1] + '" r="13" fill="#00FF5E"/><circle class="al-j" cx="' + n[0] + '" cy="' + n[1] + '" r="7" fill="#fff" stroke="#00e855" stroke-width="3"/>';
  const d0 = new Date(z.start), d1 = new Date(z.jetzt), heute = d0.getDate() === d1.getDate() && d0.getMonth() === d1.getMonth();
  s += '<text x="100" y="80" text-anchor="middle" class="al-t8">AM WASSER</text>';
  s += '<text x="100" y="116" text-anchor="middle" class="al-zeit">' + alDauer(z.jetzt - z.start) + '<tspan class="al-ss">:' + alP(sek) + '</tspan></text>';
  s += '<text x="100" y="134" text-anchor="middle" class="al-seit">seit ' + (heute ? '' : AL_TAGE[d0.getDay()] + ' ') + alUhr(z.start) + ' Uhr</text></svg>';
  return s;
}
function alHimmel(z) {
  if (!z.auf || !z.unter) return '';
  const bis = (z.unter - z.jetzt) / 60000, seit = (z.jetzt - z.auf) / 60000, f = alCl((z.jetzt - z.auf) / (z.unter - z.auf));
  const zu = /^(bedeckt|regen|schnee|gewitter|nebel)/.test(z.fw || ''), halb = z.fw === 'wolkig';
  const gold = Math.max(alCl(1 - bis / 80) * alCl(1 + bis / 35), alCl(1 - seit / 70) * alCl(1 + seit / 30)) * (zu ? 0.35 : 1), nacht = Math.max(alCl(-bis / 55), alCl(-seit / 45));
  let s = '<div class="al-tint" style="background:linear-gradient(180deg,rgba(255,140,40,' + (0.62 * gold).toFixed(3) + ') 0%,rgba(255,170,80,' + (0.34 * gold).toFixed(3) + ') 45%,rgba(255,190,120,0) 80%)"></div>'
    + '<div class="al-tint" style="background:linear-gradient(180deg,rgba(6,12,34,' + (0.86 * nacht).toFixed(3) + ') 0%,rgba(10,18,44,' + (0.66 * nacht).toFixed(3) + ') 60%,rgba(10,18,44,' + (0.3 * nacht).toFixed(3) + ') 100%)"></div>';
  if (zu) s += '<div class="al-tint" style="background:rgba(96,104,110,' + (0.42 * (1 - nacht * 0.6)).toFixed(3) + ')"></div>';
  else {
    s += '<div class="al-sterne" style="opacity:' + (alCl(nacht * 1.4 - 0.4) * (halb ? 0.5 : 1)).toFixed(3) + '"></div>';
    if (seit > -8 && bis > -8) s += '<div class="al-sonne" style="left:' + (6 + 88 * f).toFixed(2) + '%;top:' + (96 - 64 * Math.sin(Math.PI * f)).toFixed(1) + 'px;opacity:' + ((halb ? 0.6 : 1) * alCl((bis + 8) / 10) * alCl((seit + 8) / 10)).toFixed(3) + '"></div>';
    const m = z.mond, mo = alCl(nacht * 1.3 - 0.3);
    if (m && m.illum > 0.04 && mo > 0) s += '<div class="al-mond" style="top:' + (46 - 10 * alCl(nacht)).toFixed(1) + 'px;opacity:' + (mo * (halb ? 0.7 : 1)).toFixed(3) + ';'
      + (m.illum > 0.92 ? 'background:#f1ecd8' : 'box-shadow:inset ' + ((m.phase < 0.5 ? -1 : 1) * (3 + m.illum * 13)).toFixed(1) + 'px -1px 0 0 #f1ecd8') + '"></div>';
  }
  const n = /^(regen|schnee)(\d)/.exec(z.fw || '');
  if (n) s += '<div class="al-' + n[1] + ' s' + n[2] + '"></div>';
  if (z.fw === 'gewitter') s += '<div class="al-regen s3"></div><div class="al-blitz"></div>';
  if (z.fw === 'nebel') s += '<div class="al-nebel"></div>';
  return s;
}
function alZaehler(z) {
  const f = alFeier(z), roll = a => (f && (a === 'bisse' || f.art === 'fang') ? ' class="al-roll"' : '');
  return '<div class="al-zahlen"><div class="al-zk"><span>Fische</span><b' + roll('fische') + '>' + z.fische + '</b></div><div class="al-zk"><span>Bisse</span><b' + roll('bisse') + '>' + z.bisse + '</b></div>'
    + '<div class="al-zk"><span>Ohne Biss</span><b class="al-kl al-ohne">' + alDauer(z.jetzt - (z.letzterBiss || z.start)) + ' h</b></div></div>';
}
const AL_TREND = { fall: ['M5 8l9 8M14 9.5V16H7.5', 'fällt'], steig: ['M5 16l9-8M7.5 8H14v6.5', 'steigt'], stabil: ['M4 12h15M14 7l5 5-5 5', 'stabil'] };
const alSvg = (d, g, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" width="' + g + '" height="' + g + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
function alWetter(z) {
  const w = z.wx;
  if (!w) return z.wxText ? '<div class="al-wz"><span class="al-leise">' + alEsc(z.wxText) + '</span></div>' : '';
  const t = [];
  if (w.temp != null) t.push('<span>' + w.temp + ' °C</span>');
  if (w.hpa != null) t.push('<span>' + w.hpa + ' hPa</span>' + (AL_TREND[w.trend] ? alSvg(AL_TREND[w.trend][0], 15, 'al-tr ' + w.trend) + '<span class="al-leise">' + AL_TREND[w.trend][1] + '</span>' : ''));
  if (w.windName) t.push('<span class="al-wind" style="--w:' + ((Number(w.windDeg) || 0) + 180) % 360 + 'deg">' + alSvg('M12 20V5M6 11l6-6 6 6', 16) + '</span><span>' + alEsc(w.windName) + (w.windKmh != null ? ' ' + w.windKmh + ' km/h' : '') + '</span>');
  return t.length ? '<div class="al-wz">' + t.join('<span class="al-leise">·</span>') + '</div>' : '';
}
function alBanner(z) {
  const f = alFeier(z);
  if (!f || f.art !== 'fang') return '';
  return '<div class="al-banner" style="animation-delay:-' + Math.max(0, (z.jetzt - f.ab) / 1000).toFixed(2) + 's">' + alSvg('M16.8 12l4.6-4.2-.8 4.2.8 4.2zM2.6 12c1.6-3.6 4.6-5.6 8.4-5.6 2.9 0 5 1.9 5.8 5.6-.8 3.7-2.9 5.6-5.8 5.6-3.8 0-6.8-2-8.4-5.6z', 26)
    + '<div>Fang eingetragen<small>' + alEsc(f.text) + '</small></div></div>';
}
/** Der ganze Kopf als HTML. Neu zeichnen bei neuen Daten und einmal je Minute – jede Sekunde reicht ansitzTakt(). */
export function ansitzKopf(z) {
  return '<div class="al-foto"></div>' + alHimmel(z) + '<div class="al-dunkel"></div><div class="al-see">' + alEsc(z.see) + '</div><div class="al-quelle">Luftbild © HVBG Hessen</div><div class="al-mitte">' + alRing(z) + alZaehler(z) + '</div>' + alWetter(z) + alBanner(z);
}
/** Jede Sekunde: nur Ziffern, Bogen und der Punkt „jetzt“ – ohne den Kopf neu zu bauen, damit die Bewegungen weiterlaufen. */
export function ansitzTakt(el, z) {
  const q = s => el.querySelector(s), zeit = q('.al-zeit');
  if (!zeit) return;
  zeit.firstChild.data = alDauer(z.jetzt - z.start); q('.al-ss').textContent = ':' + alP(Math.floor((z.jetzt - z.start) / 1000) % 60);
  const j = alMin(z.jetzt), n = alPt(j, 80), b = q('.al-bogen');
  if (b && b.localName === 'path') b.setAttribute('d', alBogen(alMin(z.start), j, 80));
  ['.al-j', '.al-jh'].forEach(s => { const k = q(s); if (k) { k.setAttribute('cx', n[0]); k.setAttribute('cy', n[1]); } });
  const o = q('.al-ohne'); if (o) o.textContent = alDauer(z.jetzt - (z.letzterBiss || z.start)) + ' h';
}
/** Krisius Satz tippt sich: el trägt den Text in data-text. Gleicher Text → nichts tun. Bei „Bewegung reduzieren“ steht er sofort da. */
export function alTippen(el) {
  if (!el) return;
  const text = el.getAttribute('data-text') || '';
  if (el.__text === text) return;
  el.__text = text; clearInterval(el.__tipp);
  let ruhig = false; try { ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ohne matchMedia: tippen */ }
  if (ruhig || !text) { el.textContent = text; return; }
  let n = 0; const schritt = Math.max(1, Math.ceil(text.length / 48));   // höchstens rund 1,3 Sekunden
  el.textContent = '';
  el.__tipp = setInterval(() => { n = Math.min(text.length, n + schritt); el.textContent = text.slice(0, n); if (n >= text.length) clearInterval(el.__tipp); }, 28);
}

/* ---------- Kleine Helfer für den unteren Teil der Seite (App und Entwurf rechnen damit gleich) ---------- */
/** Sterne in der Ampel-Farbe wie auf dem Start: 4–5 grün, 3 gelb, 1–2 rot. */
export const alSterne = n => [0, 1, 2, 3, 4].map(i => (i < n ? (n >= 4 ? '#22d85f' : n === 3 ? '#ffc21e' : '#ff2a2a') : '#2e2e2e'));
export const alChStil = an => 'display: flex; flex-direction: column; gap: 9px; padding: 12px 14px 13px; border-radius: 14px; color: #ece8dc; ' + (an ? 'background: #0f2a18; border: 1px solid #00FF5E' : 'background: #141414; border: 1px solid #2e2e2e');
/** Fragen und Meldung bleiben im Blick: in der App fest am Bildschirm, im Entwurf fest oben auf der Tafel. */
export const alFrageStil = fest => (fest ? 'position: fixed; left: 0; top: 0; right: 0; bottom: 0' : 'position: absolute; left: 0; top: 0; width: 390px; height: 757px') + '; z-index: 14; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(0,0,0,0.74)';
export const alToastStil = fest => (fest ? 'position: fixed; left: 24px; right: 24px; bottom: 24px' : 'position: absolute; left: 24px; right: 24px; top: 668px') + '; z-index: 12; display: flex; align-items: center; gap: 10px; max-width: 342px; margin: 0 auto; box-sizing: border-box; padding: 14px 16px; border-radius: 12px; background: #141414; border: 1px solid #00FF5E; box-shadow: 0 8px 24px rgba(0,0,0,0.6)';
export const alMarkeStil = anteil => 'left: ' + (alCl(anteil) * 100).toFixed(1) + '%';
/** Stand der Chancen-Karte. fz = { art: 'zeiten' | 'ganztags' | 'spaeter' | '', zeiten: [[von, bis], …] } (Beißfenster heute). */
export function alChancen(fz, jetzt) {
  const z = (fz && fz.zeiten) || [];
  if (!z.length) return { stand: '' };
  const lauf = z.find(w => jetzt >= w[0] && jetzt < w[1]), kommt = z.find(w => w[0] > jetzt);
  if (fz.art === 'spaeter') return { stand: lauf ? 'an' : 'vor', titel: 'Je später, desto besser', unter: lauf ? 'bis die Front durch ist' : 'ab ' + alUhr(z[0][0]) + ' Uhr', breite: null };
  if (lauf && fz.art === 'ganztags') return { stand: 'an', titel: 'Beißfenster läuft', unter: 'ganztags bis in die Nacht', breite: null };
  if (lauf) return { stand: 'an', titel: 'Beißfenster läuft', unter: 'noch ' + alDauer(lauf[1] - jetzt) + ' h · bis ' + alUhr(lauf[1]), breite: (jetzt - lauf[0]) / (lauf[1] - lauf[0]) };
  if (kommt) return { stand: 'vor', titel: 'Beißfenster in ' + alDauer(kommt[0] - jetzt) + ' h', unter: alUhr(kommt[0]) + '–' + alUhr(kommt[1]) + ' Uhr', breite: 1 - alCl((kommt[0] - jetzt) / 7200000) };
  return { stand: 'aus', titel: 'Beißfenster vorbei', unter: 'zuletzt bis ' + alUhr(z[z.length - 1][1]) + ' Uhr', breite: null };
}
/** Druck-Kurve für ein Feld 90 × 22. punkte = [[ms, hPa], …]; mindestens 3 hPa Spanne, damit kleine Schwankungen klein aussehen. */
export function alKurve(punkte) {
  const p = (punkte || []).filter(x => x && x[1] != null);
  if (p.length < 2) return 'M2 11H88';
  const t0 = p[0][0], t1 = p[p.length - 1][0], w = p.map(x => x[1]), mitte = (Math.min(...w) + Math.max(...w)) / 2, spanne = Math.max(3, Math.max(...w) - Math.min(...w));
  return p.map((x, i) => (i ? 'L' : 'M') + (2 + 86 * (x[0] - t0) / Math.max(1, t1 - t0)).toFixed(1) + ' ' + (11 - 16 * (x[1] - mitte) / spanne).toFixed(1)).join('');
}
