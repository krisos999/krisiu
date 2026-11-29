// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/PlanTag.js.
export default function (DCLogic) {
class Component extends DCLogic {
/** Wetter des Tages → Hintergrund-Art. Gleiche Regeln in Entwurf und App. t = Tageswerte (regen mm, wolken %, tagMax, nachtMin °C, windKmh, wind). */
wetterArt(t) {
if (!t) return null;
const n = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const mm = n(t.regen, 0), warm = n(t.tagMax, 6), kalt = n(t.nachtMin, warm - 4), kmh = n(t.windKmh, 0), r = String(t.wind || '');
const seite = /W/.test(r) ? 1 : /O/.test(r) ? -1 : 0;   // Wind aus West treibt nach rechts, aus Ost nach links
const drift = Math.round(seite * Math.min(1, kmh / 35) * 10) / 10;
if (mm >= 0.5) {
const s = mm < 3 ? 1 : mm < 10 ? 2 : 3;
return { art: warm <= 1.5 ? 'schnee' : warm <= 3.5 && kalt <= 0.5 ? 'schneeregen' : 'regen', s, drift };
}
const w = n(t.wolken, 50);
return { art: w >= 75 ? 'bedeckt' : w >= 35 ? 'wolkig' : 'sonne', s: 1, drift };
}
wetterName(a) { return a ? { sonne: 'Sonne', wolkig: 'Wolkig', bedeckt: 'Bedeckt', regen: 'Regen', schneeregen: 'Schneeregen', schnee: 'Schnee' }[a.art] : ''; }
/** Bewegter Wetter-Hintergrund auf einem Canvas. Wird bei jedem Zeichnen gerufen – startet nur neu, wenn sich das Wetter ändert.
 Leise gehalten (dunkel, wenig Deckkraft), damit Text lesbar bleibt; hält an, wenn die Seite weg oder versteckt ist; bei „Bewegung reduzieren“ nur ein ruhiges Bild. */
bild(el, w) {
if (!el || !el.getContext || !w) return;
const key = w.art + ':' + w.s + ':' + w.drift;
if (el.__wb && el.__wb.key === key) return;
if (el.__wb) el.__wb.stop();
const ctx = el.getContext('2d'); if (!ctx) return;
let lauf = true, raf = 0, alt = 0, W = 1, H = 1, D = 1;
const ruhig = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const groesse = () => { const r = el.getBoundingClientRect(); D = Math.min(2, window.devicePixelRatio || 1); const w2 = Math.max(1, Math.round(r.width * D)), h2 = Math.max(1, Math.round(r.height * D)); if (el.width !== w2 || el.height !== h2) { el.width = w2; el.height = h2; } W = w2; H = h2; };
groesse();
const zufall = (a, b) => a + Math.random() * (b - a);
const HIMMEL = { sonne: ['#2b2412', '#0b0905'], wolkig: ['#1f1f1c', '#080807'], bedeckt: ['#1b1f25', '#07080a'], regen: ['#121b26', '#05070a'], schneeregen: ['#16202b', '#06080b'], schnee: ['#1c2636', '#070a0f'] };
const ANZAHL = { regen: [70, 140, 230], schneeregen: [60, 110, 170], schnee: [70, 130, 210] }[w.art];
const neu = (start) => ({ x: zufall(-0.1, 1.1), y: start ? Math.random() : zufall(-0.12, 0), z: zufall(0.35, 1), flocke: w.art === 'schnee' || (w.art === 'schneeregen' && Math.random() < 0.5), ph: zufall(0, 6.3) });
const teile = ANZAHL ? Array.from({ length: ANZAHL[Math.max(0, Math.min(2, w.s - 1))] }, () => neu(true)) : [];
const wolkenZahl = { sonne: 0, wolkig: 3, bedeckt: 7, regen: 5, schneeregen: 5, schnee: 4 }[w.art] || 0;
const wolken = Array.from({ length: wolkenZahl }, (_, i) => ({ x: zufall(-0.2, 1.1), y: zufall(0.02, 0.32), r: zufall(0.12, 0.22), v: zufall(0.004, 0.012) * (w.drift < 0 ? -1 : 1), a: zufall(0.05, 0.1) * (w.art === 'bedeckt' ? 1.2 : 1) }));
const sonne = w.art === 'sonne' ? 1 : w.art === 'wolkig' ? 0.55 : 0;
const malen = (t) => {
const [a, b] = HIMMEL[w.art] || HIMMEL.bedeckt;
const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(0.65, b); g.addColorStop(1, '#000000');
ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
if (sonne) {
const sx = W * 0.8, sy = Math.min(H * 0.1, W * 0.22), puls = 1 + Math.sin(t / 1800) * 0.04;
const glut = ctx.createRadialGradient(sx, sy, 0, sx, sy, W * 0.62 * puls);
glut.addColorStop(0, 'rgba(255,205,110,' + (0.32 * sonne) + ')'); glut.addColorStop(0.35, 'rgba(255,170,60,' + (0.1 * sonne) + ')'); glut.addColorStop(1, 'rgba(255,170,60,0)');
ctx.fillStyle = glut; ctx.fillRect(0, 0, W, H);
ctx.save(); ctx.translate(sx, sy); ctx.rotate(t / 26000); ctx.strokeStyle = 'rgba(255,215,130,' + (0.08 * sonne) + ')'; ctx.lineWidth = 3 * D;
for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(W * 0.1, 0); ctx.lineTo(W * (0.3 + 0.06 * Math.sin(t / 900 + i)), 0); ctx.stroke(); }
ctx.restore();
ctx.fillStyle = 'rgba(255,220,140,' + (0.5 * sonne) + ')'; ctx.beginPath(); ctx.arc(sx, sy, W * 0.065, 0, 6.3); ctx.fill();
}
wolken.forEach((c) => {
const cx = c.x * W, cy = c.y * H, r = c.r * W;
[[0, 0, 1], [0.7, 0.1, 0.75], [-0.7, 0.12, 0.7], [0.25, -0.35, 0.65]].forEach((k) => {
const px = cx + k[0] * r, py = cy + k[1] * r, rr = r * k[2] * 1.25, weich = ctx.createRadialGradient(px, py, 0, px, py, rr);
weich.addColorStop(0, 'rgba(170,180,195,' + (c.a * 1.3) + ')'); weich.addColorStop(0.55, 'rgba(170,180,195,' + (c.a * 0.8) + ')'); weich.addColorStop(1, 'rgba(170,180,195,0)');
ctx.fillStyle = weich; ctx.beginPath(); ctx.arc(px, py, rr, 0, 6.3); ctx.fill();
});
});
teile.forEach((p) => {
const x = p.x * W, y = p.y * H;
if (p.flocke) { ctx.fillStyle = 'rgba(236,242,252,' + (0.72 * p.z) + ')'; ctx.beginPath(); ctx.arc(x + Math.sin(p.ph) * 6 * D, y, (1.1 + 2.3 * p.z) * D, 0, 6.3); ctx.fill(); }
else { ctx.strokeStyle = 'rgba(170,200,235,' + (0.42 * p.z) + ')'; ctx.lineWidth = Math.max(1, 1.2 * p.z * D); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (w.drift * 0.35 + 0.04) * 22 * p.z * D, y - 22 * p.z * D); ctx.stroke(); }
});
};
const schritt = (dt) => {
wolken.forEach((c) => { c.x += c.v * dt; if (c.x > 1.35) c.x = -0.35; if (c.x < -0.35) c.x = 1.35; });
teile.forEach((p) => {
if (p.flocke) { p.y += (0.035 + 0.06 * p.z) * dt; p.x += (w.drift * 0.03 + Math.sin(p.ph) * 0.004) * dt; p.ph += dt * (0.8 + p.z); }
else { p.y += (0.75 + 0.75 * p.z) * dt; p.x += (w.drift * 0.35 + 0.04) * (0.75 + 0.75 * p.z) * dt * (H / W); }
if (p.y > 1.05 || p.x < -0.15 || p.x > 1.15) Object.assign(p, neu(false), p.x < -0.15 || p.x > 1.15 ? { x: zufall(0, 1) } : {});
});
};
const takt = (t) => {
if (!lauf) return;
if (!el.isConnected) { lauf = false; return; }
raf = requestAnimationFrame(takt);
if (document.hidden) { alt = t; return; }
const dt = alt ? Math.min(0.05, (t - alt) / 1000) : 0.016; alt = t;
groesse(); schritt(dt); malen(t);
};
el.__wb = { key, stop: () => { lauf = false; cancelAnimationFrame(raf); } };
if (ruhig) { for (let i = 0; i < 40; i++) schritt(0.05); malen(0); }
else raf = requestAnimationFrame(takt);
}
/** Krisius Rechnung für die Sterne eines Tages – Zeile für Zeile, mit denselben Schwellen wie tagesSterne (analyse.js).
 t, v = Tageswerte des Tages und des Vortags (nachtMin, tagMax, druckVon, druckBis, druckMittel, wind, windKmh, wolken, regen); art = 'weiher' oder 'baggersee'. */
sterneRechnung(t, v, art) {
if (!t) return null;
const n = (x) => typeof x === 'number' && isFinite(x);
const zahl = (x, d) => String(Math.round(x * Math.pow(10, d)) / Math.pow(10, d) + 0).replace('.', ',').replace('-', '−');
const z = []; let p = 2;   // Grundwert 2 (Wunsch des Anglers 29.11.)
const plus = (name, wert, d, warum) => { z.push({ name, wert, d, warum }); p += d; };
const dp = n(t.druckVon) && n(t.druckBis) ? t.druckBis - t.druckVon : null;
if (n(t.nachtMin)) {
const x = t.nachtMin, w = zahl(x, 0) + ' °C';
if (x < -2) plus('Nacht', w + ', Frost', -1.5, 'Frost kühlt das Wasser deutlich ab. Die Nacht zählt mehr als der Tag.');
else if (x < 0) plus('Nacht', w + ', leichter Frost', -1, 'Leichter Frost kühlt das Wasser ab. Die Nacht zählt mehr als der Tag.');
else if (x < 3) plus('Nacht', w + ', knapp über null', -0.5, 'Knapp über null kühlt das Wasser weiter aus, die Karpfen bleiben träge.');
else if (x >= 9) plus('Nacht', w + ', sehr mild', 1, 'Eine sehr milde Nacht hält das Wasser warm.');
else if (x >= 6) plus('Nacht', w + ', mild', 0.5, 'Eine milde Nacht: Das Wasser kühlt kaum ab.');
else plus('Nacht', w + ', kühl', 0, 'kühl, aber kein Frost');
}
if (dp != null) {
const w = Math.round(t.druckVon) + ' → ' + Math.round(t.druckBis) + ' hPa';
if (dp <= -4) plus('Druck', 'fällt deutlich, ' + w, 1, 'Eine Front kommt – davor fressen Karpfen oft am besten.');
else if (dp <= -1.5) plus('Druck', 'fällt, ' + w, 0.5, 'Fallender Druck kündigt die nächste Front an.');
else if (dp >= 4) plus('Druck', 'steigt stark, ' + w, -1, 'Oft nach einer Kaltfront – dann sind die Fische zäh.');
else if (dp >= 1.5) plus('Druck', 'steigt, ' + w, -0.5, 'Steigender Druck nach einer Front bremst eher.');
else plus('Druck', 'stabil, ' + w, 0, 'kaum Bewegung');
}
if (n(t.wolken)) {
const w = Math.round(t.wolken) + ' %';
if (t.wolken >= 70) plus('Wolken', w + ', bedeckt', 0.5, 'Bedeckt: Die Fische sind weniger scheu und fressen länger.');
else if (t.wolken <= 25 && n(t.druckMittel) && t.druckMittel >= 1022) plus('Wolken', w + ', klar bei Hochdruck', -0.5, 'Hell und stabil – die Fische sind vorsichtig.');
else plus('Wolken', w, 0, t.wolken <= 25 ? 'klar, aber kein Hochdruck' : 'weder bedeckt noch klar');
}
if (t.wind) {
const k = t.windKmh || 0, w = t.wind + (k < 6 ? ', kaum Wind' : ', ' + Math.round(k) + ' km/h');
if (k >= 6 && ['S', 'SW', 'W'].indexOf(t.wind) >= 0) plus('Wind', w, 0.5, 'Wind aus Süd bis West bringt milde Luft. Am Windufer sammelt sich Futter.');
else if (k >= 6 && ['N', 'NO', 'O'].indexOf(t.wind) >= 0) plus('Wind', w, -0.5, 'Wind aus Nord bis Ost bringt kalte Luft.');
else plus('Wind', w, 0, k < 6 ? 'unter 6 km/h zählt die Richtung nicht' : 'Richtung weder gut noch schlecht');
}
if (n(t.tagMax)) {   // Temperatur tagsüber (seit 29.11.)
const w = 'höchstens ' + zahl(t.tagMax, 0) + ' °C';
if (t.tagMax < 0) plus('Tag', w + ', Dauerfrost', -0.5, 'Auch tagsüber unter null – das Wasser kühlt weiter aus.');
else if (t.tagMax >= 10 && t.tagMax <= 25) plus('Tag', w + ', mild', 0.5, 'Ein milder Tag wärmt das Wasser, die Fische ziehen mit.');
else if (t.tagMax > 28) plus('Tag', w + ', große Hitze', -0.5, 'Große Hitze: Sauerstoff wird knapp, die Fische ziehen sich zurück.');
else plus('Tag', w, 0, t.tagMax > 25 ? 'sehr warm' : 'kühl');
}
if (v && n(v.tagMax) && n(t.tagMax)) {
const d = t.tagMax - v.tagMax, w = (d > 0 ? '+' : d < 0 ? '−' : '±') + zahl(Math.abs(d), 0) + ' Grad zum Vortag';
if (d >= 2) plus('Erwärmung', w, 0.5, 'Wärmer als gestern – das macht die Fische munterer.');
else if (d <= -3) plus('Abkühlung', w, -0.5, 'Deutlich kälter als gestern – das macht sie vorsichtig.');
else plus('Vortag', w, 0, 'etwa wie am Vortag');
}
if (n(t.regen)) {
const w = zahl(t.regen, 1) + ' mm';
if (t.regen >= 0.5 && t.regen <= 8) plus('Regen', w + ', leicht', 0.5, 'Leichter Regen bringt Sauerstoff und trübt das Wasser.');
else if (t.regen > 20) plus('Regen', w + ', sehr viel', -0.5, 'Sehr viel Regen bremst eher.');
else plus('Regen', t.regen < 0.5 ? 'trocken' : w, 0, t.regen < 0.5 ? 'trocken' : 'zwischen 8 und 20 mm');
}
if (v && n(v.nachtMin) && n(t.nachtMin) && t.nachtMin >= 6 && v.nachtMin >= 6) plus('Nächte', 'zwei milde Nächte in Folge', 0.5, 'Schon die zweite milde Nacht – das Wasser bleibt warm, die Fische bleiben dran.');
if (t.wind && (t.windKmh || 0) >= 12 && ['S', 'SW', 'W'].indexOf(t.wind) >= 0) plus('Wind', 'frisch, ' + Math.round(t.windKmh) + ' km/h aus ' + t.wind, 0.5, 'Frischer Wind aus Süd bis West bewegt das Wasser und treibt Futter ans Ufer.');
if (n(t.druckMittel) && t.druckMittel <= 1010) plus('Tiefdruck', Math.round(t.druckMittel) + ' hPa im Mittel', 0.5, 'Unter einem Tief sind Karpfen oft besonders aktiv.');
if (v && n(v.nachtMin) && n(t.nachtMin) && t.nachtMin - v.nachtMin >= 3 && (t.wolken || 0) >= 60 && ((v.wolken || 100) <= 50 || v.nachtMin < 2))
plus('Umschwung', 'kalt-klar → mild-trüb', 1, 'Nach Kälte wird es mild und trüb – die Top-Beißphase.');
const kaltStabil = n(t.nachtMin) && t.nachtMin < 2 && dp != null && dp > -1.5 && (t.druckMittel || 0) >= 1018;
const mildNass = n(t.nachtMin) && t.nachtMin >= 5 && t.regen >= 0.5;
if (art === 'weiher') {
const d = (p - 2) * 0.2;
if (Math.abs(d) > 0.001) plus('Weiher', 'flach, reagiert stärker', d, 'Ein flacher Weiher reagiert auf jedes Wetter um ein Fünftel stärker als ein tiefer See.');
if (kaltStabil) plus('Kalt und stabil', 'Weiher kühlt aus', -0.5, 'In kalten, stabilen Phasen läuft der flache Weiher schlechter.');
if (mildNass) plus('Mild und nass', 'Weiher legt zu', 0.5, 'Mild und nass: Der flache Weiher reagiert schnell und gut.');
} else if (kaltStabil) plus('Kalt und stabil', 'tiefes Wasser läuft', 0.5, 'In kalten, stabilen Phasen läuft der tiefe Baggersee besser.');
return { zeilen: z, roh: p, sterne: Math.max(1, Math.min(5, Math.round(p))) };
}
/** Was hätte es gebraucht? Rechnet dieselbe Rechnung mit geändertem Wetter – nur was wirklich einen Stern mehr oder weniger ergibt. */
sterneMehrWeniger(t, v, art) {
const r = this.sterneRechnung(t, v, art); if (!r) return { mehr: [], weniger: [] };
const n = (x) => typeof x === 'number' && isFinite(x);
const mit = (aend) => this.sterneRechnung(Object.assign({}, t, aend), v, art).sterne;
const dp = n(t.druckVon) && n(t.druckBis) ? t.druckBis - t.druckVon : 0, von = n(t.druckVon) ? t.druckVon : 1015;
const mehr = [], weniger = [];
const nacht = n(t.nachtMin) ? t.nachtMin : 5;
if (nacht < 3 && mit({ nachtMin: 3.5 }) > r.sterne) mehr.push('eine Nacht über 3 °C');
else if (nacht < 6 && mit({ nachtMin: 6.5 }) > r.sterne) mehr.push('eine milde Nacht ab 6 °C');
if (n(t.tagMax) && !(t.tagMax >= 10 && t.tagMax <= 25) && t.tagMax < 10 && mit({ tagMax: 11 }) > r.sterne) mehr.push('einen milden Tag ab 10 °C');
if (dp > -1.5 && n(t.druckVon) && mit({ druckBis: von - 2 }) > r.sterne) mehr.push('fallenden Druck');
else if (dp > -4 && n(t.druckVon) && mit({ druckBis: von - 4.5 }) > r.sterne) mehr.push('deutlich fallenden Druck (eine Front)');
if (!(t.wolken >= 70) && mit({ wolken: 80 }) > r.sterne) mehr.push('bedeckten Himmel');
if (!((t.windKmh || 0) >= 6 && ['S', 'SW', 'W'].indexOf(t.wind) >= 0) && mit({ wind: 'SW', windKmh: Math.max(10, t.windKmh || 0) }) > r.sterne) mehr.push('Wind aus Süd bis West');
if (!(t.regen >= 0.5 && t.regen <= 8) && mit({ regen: 2 }) > r.sterne) mehr.push(t.regen > 8 ? 'nur leichten Regen (bis 8 mm)' : 'leichten Regen');
if (!((t.windKmh || 0) >= 12 && ['S', 'SW', 'W'].indexOf(t.wind) >= 0) && mit({ wind: 'SW', windKmh: Math.max(14, t.windKmh || 0) }) > r.sterne) mehr.push('frischen Wind aus Süd bis West (ab 12 km/h)');
if (!(t.druckMittel <= 1010) && n(t.druckMittel) && mit({ druckMittel: 1006, druckVon: (t.druckVon || 1010) - (t.druckMittel - 1006), druckBis: (t.druckBis || 1010) - (t.druckMittel - 1006) }) > r.sterne) mehr.push('Tiefdruck (unter 1010 hPa)');
if (v && n(t.nachtMin) && !(t.nachtMin >= 6 && n(v.nachtMin) && v.nachtMin >= 6) && mit({ nachtMin: Math.max(6.5, t.nachtMin) }) > r.sterne && this.sterneRechnung(Object.assign({}, t, { nachtMin: Math.max(6.5, t.nachtMin) }), Object.assign({}, v, { nachtMin: Math.max(6.5, v.nachtMin || 0) }), art).sterne > r.sterne && mehr.indexOf('eine milde Nacht ab 6 °C') < 0) mehr.push('zwei milde Nächte in Folge');
if (nacht >= -2 && mit({ nachtMin: -3 }) < r.sterne) weniger.push('Frost unter −2 °C');
if (dp < 1.5 && n(t.druckVon) && mit({ druckBis: von + 2 }) < r.sterne) weniger.push('steigendem Druck');
if (!(t.wolken <= 25 && t.druckMittel >= 1022) && mit({ wolken: 10, druckMittel: Math.max(1025, t.druckMittel || 0) }) < r.sterne) weniger.push('klarem Himmel bei Hochdruck');
if (!((t.windKmh || 0) >= 6 && ['N', 'NO', 'O'].indexOf(t.wind) >= 0) && mit({ wind: 'NO', windKmh: Math.max(10, t.windKmh || 0) }) < r.sterne) weniger.push('Wind aus Nord bis Ost');
return { mehr: r.sterne < 5 ? mehr : [], weniger: r.sterne > 1 ? weniger : [] };
}
/** Was fürs ideale Wetter (5 Sterne) fehlt: Schritt für Schritt die Änderung mit dem größten Gewinn, bis 5 Sterne erreicht sind. */
sterneIdeal(t, v, art) {
const n = (x) => typeof x === 'number' && isFinite(x);
let tt = Object.assign({}, t), vv = v ? Object.assign({}, v) : null;
const von = n(t.druckVon) ? t.druckVon : 1012;
const SCHRITTE = [
['milder Nacht ab 6 °C', () => ({ t: { nachtMin: Math.max(6.5, n(tt.nachtMin) ? tt.nachtMin : 0) } })],
['zwei milden Nächten in Folge', () => (vv ? { t: { nachtMin: Math.max(6.5, n(tt.nachtMin) ? tt.nachtMin : 0) }, v: { nachtMin: Math.max(6.5, n(vv.nachtMin) ? vv.nachtMin : 0) } } : null)],
['deutlich fallendem Druck (eine Front)', () => ({ t: { druckVon: von, druckBis: von - 4.5 } })],
['Tiefdruck unter 1010 hPa', () => ({ t: { druckMittel: 1006 } })],
['bedecktem Himmel', () => ({ t: { wolken: 85 } })],
['mildem Tag ab 10 °C', () => (n(tt.tagMax) && tt.tagMax < 10 ? { t: { tagMax: 11 } } : null)],
['frischem Wind aus Süd bis West', () => ({ t: { wind: 'SW', windKmh: Math.max(14, tt.windKmh || 0) } })],
['leichtem Regen', () => ({ t: { regen: 2 } })],
['Erwärmung zum Vortag', () => (vv && n(vv.tagMax) ? { t: { tagMax: vv.tagMax + 2.5 } } : null)]
];
const liste = [], benutzt = {};
let jetzt = this.sterneRechnung(tt, vv, art);
for (let runde = 0; runde < SCHRITTE.length && jetzt.sterne < 5; runde++) {
let best = null;
SCHRITTE.forEach(([name, f]) => {
if (benutzt[name]) return; const a = f(); if (!a) return;
const t2 = Object.assign({}, tt, a.t), v2 = a.v ? Object.assign({}, vv, a.v) : vv, r2 = this.sterneRechnung(t2, v2, art);
if (r2.roh > jetzt.roh + 0.01 && (!best || r2.roh > best.r.roh)) best = { name, t2, v2, r: r2 };
});
if (!best) break;
benutzt[best.name] = true; liste.push(best.name); tt = best.t2; vv = best.v2; jetzt = best.r;
}
return jetzt.sterne >= 5 ? liste : [];
}
/** Werte für die Karte „Warum x Sterne?“ (Entwurf und App). */
warumWerte(t, v, art) {
const r = this.sterneRechnung(t, v, art); if (!r) return { mitWarum: false };
const mw = this.sterneMehrWeniger(t, v, art);
const halb = (d) => { const a = Math.abs(d), s = d > 0 ? '+' : d < 0 ? '−' : '±'; if (a < 0.001) return '±0'; if (Math.abs(a * 2 - Math.round(a * 2)) < 0.001) { const g = Math.floor(a), h = a - g > 0.25; return s + (g ? g : '') + (h ? '½' : '') ; } return s + String(Math.round(a * 10) / 10).replace('.', ','); };
const zaehlt = r.zeilen.filter((x) => Math.abs(x.d) > 0.001), egal = r.zeilen.filter((x) => Math.abs(x.d) <= 0.001);
const stern = (k) => k + (k === 1 ? ' Stern' : ' Sterne');
const liste = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' oder ' + a[a.length - 1]);
return {
mitWarum: true, warumTitel: 'Warum ' + stern(r.sterne) + '?',
warum: zaehlt.map((x) => ({ name: x.name, wert: x.wert, warum: x.warum, punkte: halb(x.d), farbe: x.d > 0 ? '#00FF5E' : '#ff8a8a' })),
egalText: egal.length ? 'Zählt heute nicht: ' + egal.map((x) => x.name + ' (' + x.wert + ')').join(' · ') : '',
summeText: '2 Grundwert ' + zaehlt.map((x) => halb(x.d).replace('+', '+ ').replace('−', '− ')).join(' ') + ' = ' + String(Math.round(r.roh * 10) / 10).replace('.', ','),
ergebnisText: '= ' + stern(r.sterne),
idealKopf: '5 Sterne gäbe es mit:', idealText: r.sterne <= 3 ? (function (l) { return l.length ? (l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]) + '.' : ''; })(this.sterneIdeal(t, v, art)) : '',
mehrKopf: 'Für ' + stern(Math.min(5, r.sterne + 1)) + ' bräuchte es:', mehrText: mw.mehr.length ? liste(mw.mehr) + '.' : (r.sterne < 5 ? 'mehrere Änderungen zusammen – eine allein reicht nicht.' : ''),
wenigerKopf: stern(Math.max(1, r.sterne - 1)) + ' wären es bei:', wenigerText: mw.weniger.length ? liste(mw.weniger) + '.' : (r.sterne > 1 ? 'mehreren schlechten Änderungen zusammen.' : '')
};
}
/** Platz-Tipp in Titel und Punkte zerlegen (Text aus der Startdatei). */
tippPunkte(text, ersatzTitel) {
const s = String(text || '').trim(); if (!s) return { titel: ersatzTitel || '', punkte: [] };
const m = /^([^:.]{2,40}):\s+([\s\S]*)$/.exec(s);
const titel = m ? m[1] : ersatzTitel || '', rest = m ? m[2] : s;
return { titel, punkte: rest.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„(])/).map((x) => x.trim()).filter(Boolean) };
}
renderVals() {
const s = this.state || {};
const VORSCHAU = { t: null, v: null, art: '', see: '', tipp: '' };   // Vorschau nur im Entwurf
const ARTEN = ['sonne', 'wolkig', 'bedeckt', 'regen', 'schneeregen', 'schnee'];
const echt = this.wetterArt({ regen: VORSCHAU.t.regen, wolken: VORSCHAU.t.wolken, tagMax: VORSCHAU.t.tagMax, nachtMin: VORSCHAU.t.nachtMin, windKmh: VORSCHAU.t.windKmh, wind: VORSCHAU.t.wind });
const w = s.vorschau == null ? echt : { art: ARTEN[s.vorschau], s: 2, drift: 0.3 };
const jetzt = ARTEN.indexOf(w.art);
return Object.assign({
wetterBild: (el) => this.bild(el, w), wetterAria: 'Wetter-Hintergrund: ' + this.wetterName(w),
mitVorschau: true, vorschauText: 'Vorschau: ' + this.wetterName(w),
vorschau: () => this.setState({ vorschau: (jetzt + 1) % ARTEN.length }),
tipp: VORSCHAU.tipp ? Object.assign({ see: VORSCHAU.see, quelle: 'Aus deiner Startdatei – nur auf deinem Handy.' }, this.tippPunkte(VORSCHAU.tipp, 'Normal')) : null
}, this.warumWerte(VORSCHAU.t, VORSCHAU.v, VORSCHAU.art));
}
}
return Component;
}
