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
renderVals() {
const s = this.state || {};
const ARTEN = ['sonne', 'wolkig', 'bedeckt', 'regen', 'schneeregen', 'schnee'];
const echt = this.wetterArt({ regen: 0, wolken: 97, tagMax: 0, nachtMin: -3, windKmh: 6, wind: 'SO' });
const w = s.vorschau == null ? echt : { art: ARTEN[s.vorschau], s: 2, drift: 0.3 };
const jetzt = ARTEN.indexOf(w.art);
return {
wetterBild: (el) => this.bild(el, w), wetterAria: 'Wetter-Hintergrund: ' + this.wetterName(w),
mitVorschau: true, vorschauText: 'Vorschau: ' + this.wetterName(w),
vorschau: () => this.setState({ vorschau: (jetzt + 1) % ARTEN.length })
};
}
}
return Component;
}
