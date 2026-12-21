// Wetter als Zeitstrahl (Entwurf B, 21.12.2026): Temperatur, Luftdruck, Regen, Wind und Wolken untereinander auf derselben Zeitachse.
// Zeichnet nur aus den Stundenwerten, die übergeben werden – nichts wird geschätzt. Dieselbe Datei zeichnet auch die Grafik im Entwurf.
// Farben in den dunklen Grundtönen der App; in den hellen Farben färbt farben.js um.

export const W = 318;
const PAD = 6, KOPF = 22;
const SPUR = [
  { k: 'temp', name: 'Temperatur', h: 62, farbe: '#ff8a3d' },
  { k: 'druck', name: 'Luftdruck', h: 62, farbe: '#ece8dc' },
  { k: 'regen', name: 'Regen', h: 40, farbe: '#4da3ff' },
  { k: 'wind', name: 'Wind', h: 30, farbe: '#4da3ff' },
  { k: 'wolken', name: 'Wolken', h: 14, farbe: '#a39f93' }
];
const R8 = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
const TAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const HOUR = 3600000;
const isNum = v => typeof v === 'number' && isFinite(v);
const f1 = v => Math.round(v * 10) / 10;
const komma = v => String(v).replace('.', ',');
export const richtung = deg => (isNum(deg) ? R8[Math.round(((deg % 360) + 360) % 360 / 45) % 8] : null);

/** Stundenraster von `von` bis `bis` (je volle Stunde) mit den Werten der Quelle; fehlende Stunden bleiben leer. */
export function raster(hours, von, bis) {
  const nach = new Map();
  for (const h of hours || []) nach.set(Math.round(h.t / HOUR), h);
  const out = [];
  for (let t = von; t <= bis; t += HOUR) out.push(Object.assign({ t }, nach.get(Math.round(t / HOUR)) || {}));
  return out;
}

/** Stunden, in denen der Luftdruck deutlich fällt: über 6 Stunden mindestens 2 hPa (1 hPa in 3 Stunden, wie vor einer Front üblich) – zusammenhängend, mindestens 3 Stunden. */
export function druckFaellt(r) {
  const fall = r.map((x, i) => {
    const a = r[i - 3], b = r[i + 3];
    return !!(a && b && isNum(a.pressureHpa) && isNum(b.pressureHpa) && b.pressureHpa - a.pressureHpa <= -2);
  });
  const bloecke = [];
  let s = -1;
  fall.concat([false]).forEach((f, i) => { if (f && s < 0) s = i; if (!f && s >= 0) { if (i - s >= 3) bloecke.push([s, i - 1]); s = -1; } });
  return bloecke;
}

const tendenz = (r, i) => {
  const a = r[Math.max(0, i - 3)], b = r[i];
  if (!a || !b || !isNum(a.pressureHpa) || !isNum(b.pressureHpa) || a === b) return '';
  const d = b.pressureHpa - a.pressureHpa;
  return d <= -1 ? ' ↘' : d >= 1 ? ' ↗' : ' →';
};
const wolkenWort = p => (!isNum(p) ? '–' : p < 20 ? 'klar' : p < 50 ? 'heiter' : p < 85 ? 'wolkig' : 'bedeckt');

/** Werte der gewählten Stunde für die Kopfzeilen der Spuren. */
export function werte(r, i, regenSumme) {
  const x = r[i] || {};
  const dir = richtung(x.windDeg);
  return {
    temp: isNum(x.tempC) ? komma(f1(x.tempC)) + ' °C' : '–',
    druck: isNum(x.pressureHpa) ? Math.round(x.pressureHpa) + ' hPa' + tendenz(r, i) : '–',
    regen: isNum(x.precipMm) ? komma(f1(x.precipMm)) + ' mm · ' + komma(f1(regenSumme)) + ' mm gesamt' : '–',
    wind: isNum(x.windKmh) ? (dir ? dir + ' ' : '') + Math.round(x.windKmh) + ' km/h' + (isNum(x.gustKmh) ? ' · Böen ' + Math.round(x.gustKmh) : '') : '–',
    wolken: isNum(x.cloudPct) ? Math.round(x.cloudPct) + ' % · ' + wolkenWort(x.cloudPct) : '–'
  };
}

/** Die ganze Grafik als SVG. opt: { jetzt (ms), wahl (Index der gewählten Stunde), tendenzAb (ms, ab da nur Tendenz) } */
export function grafik(r, opt = {}) {
  const n = r.length;
  if (n < 2) return { svg: '', hoehe: 0, werte: werte(r, 0, 0), front: [] };
  const X = i => f1(PAD + (i * (W - 2 * PAD)) / (n - 1));
  const wahl = Math.max(0, Math.min(n - 1, isNum(opt.wahl) ? opt.wahl : 0));
  const regenSumme = r.reduce((s, x) => s + (isNum(x.precipMm) ? x.precipMm : 0), 0);
  const w = werte(r, wahl, regenSumme);
  const front = druckFaellt(r);
  const o = [];
  let y = 0;
  const tage = [];
  r.forEach((x, i) => { const d = new Date(x.t); if (d.getHours() === 0 || i === 0) tage.push({ i, d }); });
  const gesamt = SPUR.reduce((s, sp) => s + KOPF + sp.h + 8, 0) + 18;
  // Hintergrund: Druckfall grün, Tendenz-Tage gestreift, Tagesgrenzen gestrichelt
  front.forEach(([a, b]) => o.push(`<rect x="${X(a)}" y="${KOPF - 4}" width="${f1(X(b) - X(a))}" height="${gesamt - KOPF - 14}" fill="#00FF5E" fill-opacity="0.13"></rect>`));
  if (isNum(opt.tendenzAb)) {
    const ab = r.findIndex(x => x.t >= opt.tendenzAb);
    if (ab > 0) o.push(`<rect x="${X(ab)}" y="${KOPF - 4}" width="${f1(X(n - 1) - X(ab))}" height="${gesamt - KOPF - 14}" fill="#a39f93" fill-opacity="0.10"></rect>`);
  }
  tage.slice(1).forEach(t => o.push(`<line x1="${X(t.i)}" x2="${X(t.i)}" y1="${KOPF - 4}" y2="${gesamt - 14}" stroke="#444444" stroke-dasharray="3 3"></line>`));
  for (const sp of SPUR) {
    const oben = y + KOPF, h = sp.h;
    o.push(`<text x="0" y="${y + 14}" fill="#a39f93" font-family="Barlow Condensed, sans-serif" font-size="12.5" font-weight="600" letter-spacing="1.6">${sp.name.toUpperCase()}</text>`);
    o.push(`<text x="${W}" y="${y + 14}" text-anchor="end" fill="${sp.k === 'druck' || sp.k === 'wolken' ? '#ece8dc' : sp.farbe}" font-family="Barlow Condensed, sans-serif" font-size="15" font-weight="700">${w[sp.k]}</text>`);
    const werteListe = r.map(x => ({ temp: x.tempC, druck: x.pressureHpa, regen: x.precipMm, wind: x.windKmh, wolken: x.cloudPct })[sp.k]);
    const da = werteListe.filter(isNum);
    if (!da.length) { o.push(`<text x="${W / 2}" y="${oben + h / 2 + 4}" text-anchor="middle" fill="#a39f93" font-family="Barlow, sans-serif" font-size="12">keine Werte</text>`); y = oben + h + 8; continue; }
    if (sp.k === 'temp' || sp.k === 'druck') {
      let mi = Math.min(...da), ma = Math.max(...da);
      const spanne = sp.k === 'druck' ? 12 : 4;
      if (ma - mi < spanne) { const m = (ma + mi) / 2; mi = m - spanne / 2; ma = m + spanne / 2; }
      const Y = v => f1(oben + 4 + (1 - (v - mi) / (ma - mi)) * (h - 8));
      const pts = werteListe.map((v, i) => (isNum(v) ? [X(i), Y(v)] : null));
      let d = '', zug = false;
      pts.forEach(p => { if (!p) { zug = false; return; } d += (zug ? 'L' : 'M') + p[0] + ' ' + p[1]; zug = true; });
      if (sp.k === 'temp') {
        const gute = pts.filter(Boolean);
        o.push(`<path d="${d}L${gute[gute.length - 1][0]} ${oben + h}L${gute[0][0]} ${oben + h}Z" fill="${sp.farbe}" fill-opacity="0.12"></path>`);
        if (mi < 0 && ma > 0) o.push(`<line x1="${PAD}" x2="${W - PAD}" y1="${Y(0)}" y2="${Y(0)}" stroke="#4da3ff" stroke-opacity="0.5" stroke-dasharray="2 3"></line><text x="${W - PAD}" y="${f1(Y(0) - 3)}" text-anchor="end" fill="#4da3ff" font-family="Barlow, sans-serif" font-size="9.5">0 °C</text>`);
      }
      o.push(`<path d="${d}" fill="none" stroke="${sp.farbe}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"></path>`);
      const iMin = werteListe.indexOf(Math.min(...da)), iMax = werteListe.indexOf(Math.max(...da));
      const marke = (i, unten) => `<text x="${Math.min(W - 20, Math.max(14, X(i)))}" y="${unten ? f1(Y(werteListe[i]) - 6) : f1(Y(werteListe[i]) + 14)}" text-anchor="middle" fill="#a39f93" font-family="Barlow, sans-serif" font-size="10">${sp.k === 'temp' ? Math.round(werteListe[i]) + '°' : Math.round(werteListe[i])}</text>`;
      o.push(marke(iMax, false), marke(iMin, true));
    } else if (sp.k === 'regen') {
      const ma = Math.max(1.5, ...da), bw = Math.max(1, (W - 2 * PAD) / n - 0.6);
      werteListe.forEach((v, i) => { if (isNum(v) && v > 0) { const hh = Math.max(1.5, (v / ma) * (h - 4)); o.push(`<rect x="${f1(X(i) - bw / 2)}" y="${f1(oben + h - hh)}" width="${f1(bw)}" height="${f1(hh)}" rx="1" fill="${sp.farbe}"></rect>`); } });
      o.push(`<line x1="${PAD}" x2="${W - PAD}" y1="${oben + h}" y2="${oben + h}" stroke="#444444"></line>`);
      if (!da.some(v => v > 0)) o.push(`<text x="${W / 2}" y="${oben + h / 2 + 4}" text-anchor="middle" fill="#a39f93" font-family="Barlow, sans-serif" font-size="12">trocken</text>`);
    } else if (sp.k === 'wind') {
      const schritt = n > 100 ? 12 : 4;
      for (let i = Math.floor(schritt / 2); i < n; i += schritt) {
        const x = r[i];
        if (!isNum(x.windDeg)) continue;
        const k = isNum(x.windKmh) ? Math.min(1, x.windKmh / 30) : 0.3, l = f1(6 + 6 * k);
        o.push(`<g transform="translate(${X(i)} ${oben + h / 2}) rotate(${f1((x.windDeg + 180) % 360)})"><path d="M0 ${l}V${-l}M-4 ${f1(-l + 4.5)}L0 ${-l}L4 ${f1(-l + 4.5)}" fill="none" stroke="${sp.farbe}" stroke-width="${f1(1.6 + k)}" stroke-linecap="round" stroke-linejoin="round"></path></g>`);
      }
    } else if (sp.k === 'wolken') {
      const bw = (W - 2 * PAD) / (n - 1) + 0.4;
      werteListe.forEach((v, i) => { if (isNum(v)) o.push(`<rect x="${f1(X(i) - bw / 2)}" y="${oben}" width="${f1(bw)}" height="${h}" fill="${sp.farbe}" fill-opacity="${f1((v / 100) * 0.85)}"></rect>`); });
    }
    y = oben + h + 8;
  }
  // Tage unter der Achse
  tage.forEach((t, k) => {
    const ende = k + 1 < tage.length ? tage[k + 1].i : n - 1, mitte = (X(t.i) + X(ende)) / 2;
    const heute = isNum(opt.jetzt) && new Date(opt.jetzt).toDateString() === t.d.toDateString();
    const lang = n <= 100;
    const txt = heute ? 'HEUTE' : (TAG[t.d.getDay()] + (lang ? ' ' + t.d.getDate() + '.' + (t.d.getMonth() + 1) + '.' : '')).toUpperCase();
    if (ende - t.i >= (lang ? 8 : 12)) o.push(`<text x="${f1(mitte)}" y="${y + 10}" text-anchor="middle" fill="#a39f93" font-family="Barlow Condensed, sans-serif" font-size="12" font-weight="600" letter-spacing="1">${txt}</text>`);
  });
  // jetzt und gewählte Stunde
  if (isNum(opt.jetzt)) {
    const ij = r.findIndex(x => x.t > opt.jetzt) - 1;
    if (ij >= 0) o.push(`<line x1="${X(ij)}" x2="${X(ij)}" y1="${KOPF - 4}" y2="${gesamt - 14}" stroke="#a39f93" stroke-width="1"></line>`);
  }
  o.push(`<line x1="${X(wahl)}" x2="${X(wahl)}" y1="${KOPF - 4}" y2="${gesamt - 14}" stroke="#ece8dc" stroke-width="1.6"></line>`);
  let ry = 0;
  for (const sp of SPUR) {
    const oben = ry + KOPF, x = r[wahl] || {};
    const v = { temp: x.tempC, druck: x.pressureHpa }[sp.k];
    if (isNum(v)) {
      const da = r.map(z => ({ temp: z.tempC, druck: z.pressureHpa })[sp.k]).filter(isNum);
      let mi = Math.min(...da), ma = Math.max(...da);
      const spanne = sp.k === 'druck' ? 12 : 4;
      if (ma - mi < spanne) { const m = (ma + mi) / 2; mi = m - spanne / 2; ma = m + spanne / 2; }
      o.push(`<circle cx="${X(wahl)}" cy="${f1(oben + 4 + (1 - (v - mi) / (ma - mi)) * (sp.h - 8))}" r="4" fill="${sp.farbe}" stroke="#000000" stroke-width="1.5"></circle>`);
    }
    ry = oben + sp.h + 8;
  }
  const svg = `<svg width="${W}" height="${gesamt}" viewBox="0 0 ${W} ${gesamt}" aria-hidden="true" style="display: block; overflow: visible">${o.join('')}</svg>`;
  return { svg, hoehe: gesamt, werte: w, front, X, n };
}

/** Index der Stunde unter dem Finger (x relativ zur Grafik). */
export function stundeBei(x, n) {
  return Math.max(0, Math.min(n - 1, Math.round(((x - PAD) / (W - 2 * PAD)) * (n - 1))));
}

/** „Di 22.12. · 14 Uhr“ */
export function stundeText(t, jetzt) {
  const d = new Date(t), h = d.getHours();
  const heute = jetzt && new Date(jetzt).toDateString() === d.toDateString();
  return (heute ? 'Heute' : TAG[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.') + ' · ' + h + ' Uhr';
}

/** Ein Satz zur Legende: wo der Druck deutlich fällt. */
export function frontText(r, front, jetzt) {
  if (!front.length) return 'Kein deutlicher Druckfall in diesen Tagen.';
  const [a, b] = front[0], von = new Date(r[a].t), bis = new Date(r[b].t);
  const heute = new Date(jetzt || Date.now()).toDateString();
  const tag = d => (d.toDateString() === heute ? 'heute' : TAG[d.getDay()]);
  const wann = von.toDateString() === bis.toDateString() ? tag(von) + ' ' + von.getHours() + '–' + bis.getHours() + ' Uhr' : tag(von) + ' ' + von.getHours() + ' Uhr bis ' + tag(bis) + ' ' + bis.getHours() + ' Uhr';
  return 'Grün hinterlegt: Luftdruck fällt deutlich (' + wann + (front.length > 1 ? ', dazu ' + (front.length - 1) + '× mehr' : '') + ').';
}
