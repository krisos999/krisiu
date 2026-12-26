// Ansitz läuft – lebende Seite (0.61.0), Aufbau 1:1 wie Entwurf Ansitz. Der Kopf (Uhr-Ring, Himmel, Zähler, Wetter-Zeile, Fang-Moment)
// wird von ui/ansitzlive.js gezeichnet: jede Sekunde die Uhr, jede Minute und bei neuen Daten der ganze Kopf.
import V from '../vorlagen/Ansitz.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { on } from '../core/bus.js';
import { lakes, entries, settings } from '../core/repo.js';
import { syncWeather } from '../core/weather-sync.js';
import { go, sicher, uhrzeit, dauer, zahl } from '../ui/app.js';
import { jetzt, laufenderAnsitz, zahlen, rutenVon, wetterJetzt, krisiuHinweise, STIMMUNG } from '../ui/daten.js';
import { tagesBewertung, heute0 } from './wetter.js';
import { HOUR, isNum, compass } from '../core/util.js';
import { sunTimes, moonAt } from '../core/astro.js';
import { ansitzKopf, ansitzTakt, alTippen, alDauer, alUhr, alSterne, alChStil, alFrageStil, alToastStil, alMarkeStil, alChancen, alKurve } from '../ui/ansitzlive.js';
import { knoepfe } from '../core/krisiu-knoepfe.js';

export const ROT = '#ff1e1e', AUS = '#2e2e2e';
export const sternFarben = n => [0, 1, 2, 3, 4].map(i => (i < n ? ROT : AUS));
export const rutenText = r => (r && (r.spot || (r.koeder && r.koeder.length))) ? [r.spot || 'Spot offen', (r.koeder || []).join(', ') || 'Köder offen'].join(' · ') : null;
export const eingerichtet = r => !!rutenText(r);

/** Fehlbiss an einer Rute speichern (mit Spot, Köder, Montage der Rute). */
export async function fehlbissSpeichern(s, nr) {
  const r = rutenVon(s).find(x => x.nr === nr) || {};
  const e = await sicher(() => entries.save({
    lakeId: s.lakeId, sessionId: s.id, type: 'fehlbiss', time: jetzt(), rod: 'Rute ' + nr,
    bait: (r.koeder || []).join(' + ') || null, spotName: r.spot || null, rig: r.montage || null,
    spotXY: r.kx != null ? { x: r.kx, y: r.ky } : null, entfernungM: r.entfernungM || null
  }));
  if (e) syncWeather();
  return e;
}

const MIN = 60000, ms = d => (isNum(d) ? d : d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : null);   // sunTimes liefert Millisekunden
const stunden = hours => (hours || []).filter(h => isNum(h.t)).sort((a, b) => a.t - b.t);
const gilt = (H, t) => H.filter(h => h.t <= t + 30 * MIN).pop() || null;   // die Stunde, die zu diesem Zeitpunkt gilt
const LANG = { N: 'Nord', NO: 'Nordost', O: 'Ost', SO: 'Südost', S: 'Süd', SW: 'Südwest', W: 'West', NW: 'Nordwest' };
const vz = n => (n > 0 ? '+' : '−') + Math.abs(n);

/** Beißfenster des Tages als Uhrzeiten – aus dem Satz der Regeln (ui/analyse.js beissfenster) und der Sonne am Gewässer.
 *  „11 bis 15 Uhr und die Dämmerung“ → 11–15 Uhr, dazu morgens und abends die Dämmerung (abends: 45 min vor Sonnenuntergang bis 30 min nach
 *  dem Ende der Dämmerung; morgens entsprechend). „ganztags bis in die Nacht“ → vom ersten Licht bis Mitternacht.
 *  „je später, desto besser“ → ab 15 Uhr bis Mitternacht. Die Minuten-Grenzen der Dämmerung sind eine Festlegung für die Anzeige. */
export function fensterZeiten(fenster, sonne, tagMs) {
  if (!fenster) return { art: '', zeiten: [] };
  const h = n => tagMs + n * HOUR, z = fenster.zeit || '';
  const auf = sonne ? ms(sonne.sunrise) : null, unter = sonne ? ms(sonne.sunset) : null, dawn = sonne ? ms(sonne.dawn) : null, dusk = sonne ? ms(sonne.dusk) : null;
  if (/^ganztags/.test(z)) return { art: 'ganztags', zeiten: [[dawn || h(7), h(24)]] };
  if (/^je später/.test(z)) return { art: 'spaeter', zeiten: [[h(15), h(24)]] };
  const roh = [];
  if (dawn && auf) roh.push([dawn - 30 * MIN, auf + 45 * MIN]);
  roh.push([h(11), h(15)]);
  if (unter && dusk) roh.push([unter - 45 * MIN, dusk + 30 * MIN]);
  const zeiten = [];   // Fenster, die sich berühren, zu einem machen
  roh.sort((a, b) => a[0] - b[0]).forEach(w => { const l = zeiten[zeiten.length - 1]; if (l && w[0] <= l[1]) l[1] = Math.max(l[1], w[1]); else zeiten.push(w.slice()); });
  return { art: 'zeiten', zeiten };
}
/** Wetter im Kopf-Foto: das, was in dieser Stunde ist – nicht die Vorhersage der nächsten Stunden wie auf dem Start.
 *  Gewitter · Schnee oder Regen (ab 0,2 mm; Stärke 2 ab 0,5 mm, 3 ab 2 mm; Schnee bei höchstens 0,5 °C) · Nebel · bedeckt (ab 75 %) · wolkig (ab 35 %) · sonst klar. */
export function himmelJetzt(hours, jetzt) {
  const h = gilt(stunden(hours), jetzt);
  if (!h || jetzt - h.t > 2 * HOUR) return '';
  const mm = h.precipMm || 0, wolken = h.cloudPct || 0;
  if (h.art === 'thunderstorm') return 'gewitter';
  if (mm >= 0.2) return (isNum(h.tempC) && h.tempC <= 0.5 ? 'schnee' : 'regen') + (mm >= 2 ? 3 : mm >= 0.5 ? 2 : 1);
  if (h.art === 'fog' || (isNum(h.sichtM) && h.sichtM < 1000)) return 'nebel';
  return wolken >= 75 ? 'bedeckt' : wolken >= 35 ? 'wolkig' : '';
}
/** Wetter jetzt aus den Stunden: Temperatur, Druck mit Tendenz über 3 Stunden (wie druckKlasse: ab ±0,5 hPa), Wind. */
export function wetterAus(hours, jetzt) {
  const H = stunden(hours), cur = gilt(H, jetzt);
  if (!cur || jetzt - cur.t > 2 * HOUR) return null;
  const vor = H.filter(h => h.t <= cur.t - 3 * HOUR).pop();
  const d = vor && cur.t - vor.t <= 4 * HOUR && isNum(vor.pressureHpa) && isNum(cur.pressureHpa) ? cur.pressureHpa - vor.pressureHpa : null;
  return { temp: isNum(cur.tempC) ? Math.round(cur.tempC) : null, hpa: isNum(cur.pressureHpa) ? Math.round(cur.pressureHpa) : null, trend: d == null ? '' : d <= -0.5 ? 'fall' : d >= 0.5 ? 'steig' : 'stabil',
    windName: compass(cur.windDeg), windDeg: isNum(cur.windDeg) ? cur.windDeg : null, windKmh: isNum(cur.windKmh) ? Math.round(cur.windKmh) : null, roh: cur };
}
/** Karte „Wetter seit dem Start“: Werte jetzt, Unterschied zum Start (bei langen Ansitzen: zu vor 24 Stunden), Druck-Kurve. */
export function wetterSeitStart(hours, startMs, jetzt) {
  const w = wetterAus(hours, jetzt); if (!w) return null;
  const H = stunden(hours), lang = jetzt - startMs > 24 * HOUR, a = gilt(H, lang ? jetzt - 24 * HOUR : startMs) || H[0], seit = lang ? 'in 24 h' : 'seit Start';
  const dT = isNum(a.tempC) && isNum(w.roh.tempC) ? Math.round(w.roh.tempC - a.tempC) : null, dP = isNum(a.pressureHpa) && isNum(w.roh.pressureHpa) ? Math.round(w.roh.pressureHpa - a.pressureHpa) : null;
  const windVor = compass(a.windDeg);
  return {
    luft: w.temp != null ? w.temp + ' °C' : '–', luftSeit: dT == null ? '' : seit + (dT ? ' ' + vz(dT) + ' °C' : ' gleich'),
    druck: w.hpa != null ? w.hpa + ' hPa' : '–', pfad: alKurve(H.filter(h => h.t >= a.t && h.t <= w.roh.t && isNum(h.pressureHpa)).map(h => [h.t, h.pressureHpa])),
    farbe: dP != null && dP <= -1 ? '#00FF5E' : '#a39f93', druckSeit: dP == null ? '' : seit + (dP ? ' ' + vz(dP) + ' hPa' : ' gleich'),
    wind: w.windName ? w.windName + (w.windKmh != null ? ' ' + w.windKmh : '') : '–', windStil: '--w: ' + (((w.windDeg || 0) + 180) % 360) + 'deg',
    windSeit: 'km/h' + (windVor && w.windName && windVor !== w.windName ? ' · vorher ' + windVor : '')
  };
}
/** „Was kommt“ in den nächsten 12 Stunden: Sonne, Regen oder Schnee, Winddreher (ab 90°), Frost – höchstens drei, die nächsten zuerst.
 *  Das Beißfenster steht in der Chancen-Karte darüber und kommt hier nicht noch einmal. */
export function wasKommt(hours, sonne, sonneMorgen, jetzt) {
  const out = [];
  const auf = sonne ? ms(sonne.sunrise) : null, unter = sonne ? ms(sonne.sunset) : null, mAuf = sonneMorgen ? ms(sonneMorgen.sunrise) : null;
  const aufgang = (t, hell) => ({ ts: t, ik: 'auf', titel: 'Sonnenaufgang', unter: alUhr(t) + ' Uhr' + (hell ? ' · hell ab ' + alUhr(hell) : '') });
  if (auf && jetzt < auf) out.push(aufgang(auf, ms(sonne.dawn)));
  else if (unter && jetzt < unter) out.push({ ts: unter, ik: 'unter', titel: 'Sonnenuntergang', unter: alUhr(unter) + ' Uhr' + (ms(sonne.dusk) ? ' · Dämmerung bis ' + alUhr(ms(sonne.dusk)) : '') });
  else if (mAuf) out.push(aufgang(mAuf, ms(sonneMorgen.dawn)));
  const H = stunden(hours), cur = gilt(H, jetzt), Z = H.filter(h => h.t > jetzt && h.t <= jetzt + 12 * HOUR);
  if (cur && jetzt - cur.t <= 2 * HOUR) {
    const nass = h => (h.precipMm || 0) >= 0.2, sektor = h => Math.round(h.windDeg / 45) % 8;
    if (!nass(cur)) {
      const h = Z.find(nass);
      if (h) { const schnee = isNum(h.tempC) && h.tempC <= 0.5; out.push({ ts: h.t, ik: schnee ? 'schnee' : 'regen', titel: schnee ? 'Schnee setzt ein' : 'Regen setzt ein', unter: 'ab ' + alUhr(h.t) + ' Uhr' }); }
    } else {
      const h = Z.find((x, k) => !nass(x) && (!Z[k + 1] || !nass(Z[k + 1])));
      if (h) out.push({ ts: h.t, ik: 'trocken', titel: 'Es wird trocken', unter: 'ab ' + alUhr(h.t) + ' Uhr' });
    }
    if (isNum(cur.windDeg)) {
      const s0 = sektor(cur), h = Z.find(x => isNum(x.windDeg) && (x.windKmh || 0) >= 5 && Math.min((sektor(x) - s0 + 8) % 8, (s0 - sektor(x) + 8) % 8) >= 2);
      if (h) out.push({ ts: h.t, ik: 'wind', titel: 'Wind dreht auf ' + (LANG[compass(h.windDeg)] || compass(h.windDeg)), unter: 'ab ' + alUhr(h.t) + ' Uhr' + (isNum(h.windKmh) ? ' · ' + Math.round(h.windKmh) + ' km/h' : '') });
    }
    if (isNum(cur.tempC) && cur.tempC > 0) { const h = Z.find(x => isNum(x.tempC) && x.tempC <= 0); if (h) out.push({ ts: h.t, ik: 'frost', titel: 'Frost', unter: 'ab ' + alUhr(h.t) + ' Uhr' }); }
  }
  return out.filter(x => x.ts > jetzt).sort((a, b) => a.ts - b.ts).slice(0, 3);
}
/** Alles, was im Ansitz war, als eine Reihe (älteste zuerst): Fänge, Fehlbisse, verlorene Fische, Beobachtungen, Futter. */
export function ereignisse(s, eintraege) {
  const rute = e => (e.rod ? ' · ' + e.rod : ''), out = [];
  (eintraege || []).forEach(e => {
    if (e.type === 'fang') out.push({ id: e.id, ts: e.ts, art: 'fang', rod: e.rod, text: 'Fang · ' + (e.species || 'Fisch') + (isNum(e.weightKg) ? ' ' + zahl(e.weightKg) + ' kg' : '') + rute(e), link: '#/FangKarte/' + e.id, neuAb: e.createdAt });
    else if (e.type === 'fehlbiss') out.push({ id: e.id, ts: e.ts, art: 'fehl', rod: e.rod, text: 'Fehlbiss' + rute(e), link: '#/Auswertung/' + s.id, neuAb: e.createdAt });
    else if (e.type === 'verloren') out.push({ id: e.id, ts: e.ts, art: 'verloren', rod: e.rod, text: 'Fisch verloren' + rute(e), link: '#/Auswertung/' + s.id, neuAb: e.createdAt });
    else if (e.type === 'beobachtung') out.push({ id: e.id, ts: e.ts, art: 'beob', text: 'Beobachtung · ' + (e.kind || 'notiert'), link: '#/Beobachtungen/a~' + s.id });
  });
  (s.feedings || []).forEach((f, i) => { const t = Date.parse(f.time); if (isNum(t)) out.push({ id: 'f' + i, ts: t, art: 'futter', text: 'Gefüttert' + (isNum(f.kg) ? ' · ' + zahl(f.kg) + ' kg' : '') + (f.type ? ' ' + f.type : ''), link: '#/Auswertung/' + s.id }); });
  return out.filter(e => isNum(e.ts)).sort((a, b) => a.ts - b.ts);
}

async function laden() {
  const s = await laufenderAnsitz();
  if (!s) return null;
  const lake = await lakes.get(s.lakeId);
  return { s, lake, z: await zahlen(s) };
}

class Ansitz extends DCLogic {
  /** Prüfungen setzen localStorage krisiu-sofort = 1: Hinweise ohne Takt (sofort). Im Alltag nie gesetzt. */
  static ohneWarten() { try { return localStorage.getItem('krisiu-sofort') === '1'; } catch (e) { return false; } }
  static thema(x) { return x.spiel ? 'spiel' : x.schnell ? 'schnell' : String(x.schluessel || '').split(':')[0]; }
  componentDidMount() {
    if (!this.props.daten) { go('Main'); return; }
    this.uhr = setInterval(() => { this.wetterHolen(); this.forceUpdate(); }, 30000);
    this.sek = setInterval(() => this.malen(false), 1000);   // die Ansitz-Uhr
    this.feiern();
    this.aus = on('data', async () => { const d = await this.props.neuLaden(); if (d) { this.props.daten = d; this.feiern(); this.forceUpdate(); } });
    this.wetterHolen(true);
    this.hinweiseHolen(); this.hUhr = setInterval(() => this.hinweiseHolen(), 5 * 60000);
    this.mitteilung(); this.mUhr = setInterval(() => this.mitteilung(), 10 * 60000);
    this.erl = () => this.mitteilung(); window.addEventListener('krisiu-erlaubnis', this.erl);
    const t = sessionStorage.getItem('krisiu-toast');
    if (t) { sessionStorage.removeItem('krisiu-toast'); this.zeige(t); }
    // Schnellstart „Fehlbiss“ vom App-Symbol: gleich die Rutenfrage zeigen
    try { if (sessionStorage.getItem('krisiu-schnell') === 'fehlbiss') { sessionStorage.removeItem('krisiu-schnell'); this.setState({ schritt: 'rute' }); } } catch (e) { /* ohne Speicher: normaler Ansitz */ }
  }
  /** Die stille Ansitz-Mitteilung mit „Biss!“ und „Sprechen“ aktuell halten. */
  async mitteilung() {
    const { s, lake } = this.props.daten || {}; if (!s) return;
    const z = await zahlen(s).catch(() => null);
    const M = await import('../core/mitteilungen.js');
    M.ansitzMitteilung({ titel: 'Krisiu · Ansitz läuft', text: [lake ? lake.name : null, dauer(Date.now() - s.startTs), z ? z.fische + (z.fische === 1 ? ' Fisch' : ' Fische') : null].filter(Boolean).join(' · ') });
  }
  componentWillUnmount() { clearInterval(this.sek); clearTimeout(this.tTakt); window.removeEventListener('krisiu-erlaubnis', this.erl); clearInterval(this.mUhr); clearInterval(this.uhr); clearInterval(this.hUhr); clearTimeout(this._t); if (this.aus) this.aus(); }
  /** Wetter des Tages (Sterne, Beißfenster, Stunden): beim Start, nach Mitternacht und spätestens alle 30 Minuten neu. */
  wetterHolen(sofort) {
    const lake = this.props.daten && this.props.daten.lake, tag = heute0();
    if (!lake) { if (sofort) this.setState({ bw: null }); return; }
    if (!sofort && this._bwTag === tag && Date.now() - (this._bwAt || 0) < 30 * 60000) return;
    this._bwTag = tag; this._bwAt = Date.now();
    tagesBewertung(lake, tag).then(bw => this.setState({ bw })).catch(() => this.setState({ bw: null }));
  }
  /** Fang-Moment: ein eben eingetragener Fang (höchstens 25 Sekunden alt) wird einmal gefeiert – Ring pulsiert, Zahl rollt, kurze Vibration. */
  feiern() {
    const d = this.props.daten; if (!d) return;
    const f = d.z.eintraege.filter(e => e.type === 'fang').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
    if (!f || Date.now() - (f.createdAt || 0) > 25000) return;
    let schon = ''; try { schon = sessionStorage.getItem('krisiu-gefeiert') || ''; } catch (e) { /* ohne Speicher: feiern */ }
    if (schon === f.id) return;
    try { sessionStorage.setItem('krisiu-gefeiert', f.id); } catch (e) { /* egal */ }
    this._feier = { id: f.id, art: 'fang', ab: Date.now(), text: [(f.species || 'Fisch') + (isNum(f.weightKg) ? ' ' + zahl(f.weightKg) + ' kg' : ''), f.rod, f.time.slice(11, 16) + ' Uhr'].filter(Boolean).join(' · ') };
    try { if (navigator.vibrate) navigator.vibrate([40, 60, 40]); } catch (e) { /* ohne Vibration */ }
    this.malen(true);
  }
  /** Zustand für den lebenden Kopf (ui/ansitzlive.js). Sonne, Fenster und Ereignisse rechnet renderVals vor (this._basis). */
  zustand() { return Object.assign({}, this._basis, { jetzt: Date.now(), feier: this._feier && Date.now() - this._feier.ab < 4500 ? this._feier : null }); }
  /** Kopf zeichnen: ganz bei neuen Daten und jeder vollen Minute, sonst nur die Uhr. */
  malen(ganz) {
    const el = this._live; if (!el || !this._basis) return;
    const z = this.zustand(), art = [this._basis.art, Math.floor(z.jetzt / 60000), z.feier ? z.feier.ab : 0].join('|');
    if (ganz || art !== this._art) { this._art = art; el.innerHTML = ansitzKopf(z); } else ansitzTakt(el, z);
  }
  /** Krisiu-Hinweise nach festen Regeln – mit Takt, damit es sich wie ein Mensch anfühlt (Wunsch des Anglers 29.11.):
   *  nicht gleich beim Start, sondern zufällig nach 5 bis 12 Minuten; danach Pausen von 15 bis 40 Minuten; neue Themen vor alten.
   *  Sofort nur: Sturm-Warnung und offener Schnell-Biss. Fang und Fehlbiss: ein bis fünf Minuten danach. */
  async hinweiseHolen() {
    const { s, lake } = this.props.daten;
    const { wx } = await wetterJetzt(lake).catch(() => ({ wx: null }));
    const liste = await krisiuHinweise(s, lake, wx).catch(() => []);
    const zu = (await settings.get('hinweise-zu:' + s.id)) || {};
    // Wenn lange nix los ist: Krisiu schlägt eine Runde Boilie-Jagd vor (Entwurf „SpielVorschlag“)
    const z = await zahlen(s).catch(() => null);
    const letzte = z && z.eintraege.length ? Math.max(s.startTs, ...z.eintraege.filter(e => e.type !== 'beobachtung').map(e => e.ts)) : s.startTs;
    const ruhig = (Date.now() - letzte) / 3600e3;
    if (ruhig >= 2) {
      const hh = Math.floor(ruhig), mm = Math.floor((ruhig - hh) * 60);
      liste.push({ art: 'langweilt', spiel: true, schluessel: 'spiel', text: `Seit ${hh} ${hh === 1 ? 'Stunde' : 'Stunden'}${mm >= 5 ? ' ' + mm : ''} kein Zupfer. Lust auf eine Runde Boilie-Jagd? Läuft auch ohne Netz – und mit Pause, sobald sich an den Ruten was tut.`, grund: 'dein Ansitz' });
    }
    // Offene Schnell-Bisse aus der Mitteilung zuerst: Fang oder Fehlbiss?
    (z ? z.eintraege : []).filter(e => e.notes === 'Schnell-Biss (offen)' && Date.now() - e.ts < 6 * 3600e3).forEach(e => {
      liste.unshift({ art: 'daumen', schnell: e, schluessel: 'schnell:' + e.id, text: `Biss um ${e.time.slice(11)}${e.rod ? ' an ' + e.rod : ''} – war’s ein Fisch? Dann trag ihn ein.`, grund: 'dein Biss' });
    });
    const jetztMs = Date.now(), takt = await this.taktHolen(s);
    const offen = liste.filter(x => !(zu[x.schluessel || x.text] > jetztMs));
    const thema = Ansitz.thema;
    const ohneWarten = Ansitz.ohneWarten();   // nur für Prüfungen: Takt aus
    const fest = (x, a, b) => { if (ohneWarten) return 0; let h = 3; for (const c of String(x)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return a + (h % 1000) / 1000 * (b - a); };
    let h = offen.find(x => x.schnell || thema(x) === 'sturm')
      || offen.find(x => (thema(x) === 'fang' || thema(x) === 'fehlbiss') && x.ts && jetztMs >= x.ts + fest(x.schluessel, thema(x) === 'fang' ? 60 : 120, thema(x) === 'fang' ? 180 : 300) * 1000)
      || (takt.aktuell ? offen.find(x => (x.schluessel || x.text) === takt.aktuell) : null) || null;
    if (!h && (ohneWarten || jetztMs >= takt.ab)) {
      const DRINGEND = ['dunkel', 'fenster', 'regenKommt', 'morgen'];
      const kandidaten = offen.filter(x => !['fang', 'fehlbiss', 'sturm', 'schnell'].includes(thema(x)));
      kandidaten.sort((a, b) => ((takt.gezeigt[thema(a)] ? 1 : 0) - (takt.gezeigt[thema(b)] ? 1 : 0))
        || ((DRINGEND.includes(thema(b)) ? 1 : 0) - (DRINGEND.includes(thema(a)) ? 1 : 0))
        || (fest(thema(a) + takt.ab, 0, 1) - fest(thema(b) + takt.ab, 0, 1)));
      h = kandidaten[0] || null;
      if (h) { takt.aktuell = h.schluessel || h.text; takt.gezeigt[thema(h)] = jetztMs; await settings.set('krisiu-takt:' + s.id, takt); }
    }
    // Der nächste Blick genau dann, wenn Krisiu wieder etwas sagen darf (oder ein Fang-/Fehlbiss-Satz fällig wird)
    clearTimeout(this.tTakt);
    const faellig = [takt.ab].concat(offen.filter(x => x.ts && (thema(x) === 'fang' || thema(x) === 'fehlbiss')).map(x => x.ts + fest(x.schluessel, thema(x) === 'fang' ? 60 : 120, thema(x) === 'fang' ? 180 : 300) * 1000)).filter(t => t > jetztMs);
    if (!h && faellig.length) this.tTakt = setTimeout(() => this.hinweiseHolen(), Math.min(...faellig) - jetztMs + 800);
    this.setState({ hinweisRoh: h || null });
  }
  /** Takt je Ansitz: ab wann Krisiu wieder etwas sagen darf, welche Themen schon dran waren, was gerade steht. */
  async taktHolen(s) {
    const key = 'krisiu-takt:' + s.id;
    let t = await settings.get(key);
    if (!t) {
      const basis = Date.now() - s.startTs < 15 * 60000 ? s.startTs : Date.now();
      t = { ab: basis + (5 + Math.random() * 7) * 60000, gezeigt: {}, aktuell: null };
      await settings.set(key, t);
    }
    return t;
  }
  async hinweisWeg(dauerMs) {
    const h = (this.state || {}).hinweisRoh; if (!h) return;
    const s = this.props.daten.s, key = 'hinweise-zu:' + s.id;
    const zu = (await settings.get(key)) || {};
    zu[h.schluessel || h.text] = Date.now() + dauerMs; await settings.set(key, zu);
    // Nach jeder Antwort eine Pause, bevor Krisiu sich wieder meldet (15 bis 40 Minuten, zufällig)
    const takt = await this.taktHolen(s);
    if (!h.schnell) { takt.ab = Date.now() + (15 + Math.random() * 25) * 60000; takt.aktuell = null; await settings.set('krisiu-takt:' + s.id, takt); }
    this.setState({ hinweisRoh: null });
    setTimeout(() => this.hinweiseHolen(), 50);
  }
  zeige(text, mehr) {
    this.setState(Object.assign({ schritt: '', toast: text }, mehr || {}));
    clearTimeout(this._t);
    this._t = setTimeout(() => this.setState({ toast: '' }), 2600);
  }
  async fehlbiss(nr) {
    const e = await fehlbissSpeichern(this.props.daten.s, nr);
    if (e) { this._feier = { id: e.id, art: 'fehl', ab: Date.now(), text: '' }; try { if (navigator.vibrate) navigator.vibrate(30); } catch (x) { /* ohne Vibration */ } this.zeige('Fehlbiss an Rute ' + nr + ' um ' + e.time.slice(11) + ' gespeichert'); }
    else this.setState({ schritt: '' });
  }
  renderVals() {
    const d = this.props.daten;
    if (!d) return {};
    const st = this.state || {}, { s, lake, z } = d, jetzt = Date.now(), tag = heute0(jetzt);
    const ruten = rutenVon(s), bw = st.bw, hours = bw ? bw.hours : null;
    const n = bw && bw.b ? bw.b.sterne : 0;
    const schritt = st.schritt || '', nr = st.nr || 1;
    const [emo, txt] = STIMMUNG.happy;
    const anzahl = ruten.filter(eingerichtet).length;
    // Sonne und Mond am Gewässer, Beißfenster als Uhrzeiten
    const ort = lake && isNum(lake.lat) && isNum(lake.lon);
    const sonne = ort ? sunTimes(new Date(jetzt), lake.lat, lake.lon) : null, sonneMorgen = ort ? sunTimes(new Date(tag + 36 * HOUR), lake.lat, lake.lon) : null;
    const auf = sonne ? ms(sonne.sunrise) : null, unter = sonne ? ms(sonne.sunset) : null;
    const fz = fensterZeiten(bw && bw.b ? bw.fenster : null, sonne, tag), ch = alChancen(fz, jetzt), an = ch.stand === 'an';
    // Ereignisse: für den Ring (letzte 24 Stunden), die Ruten und „Was bisher war“
    const ev = ereignisse(s, z.eintraege), biss = ev.filter(e => ['fang', 'fehl', 'verloren'].includes(e.art));
    const wx = wetterAus(hours, jetzt), wk = wetterSeitStart(hours, s.startTs, jetzt), kommt = wasKommt(hours, sonne, sonneMorgen, jetzt);
    const feier = this._feier && jetzt - this._feier.ab < 4500 ? this._feier : null;
    this._basis = {
      start: s.startTs, see: lake ? lake.name : 'Ansitz', auf, unter, mond: ort ? moonAt(jetzt) : null, fw: himmelJetzt(hours, jetzt),
      fenster: fz.zeiten, ev: ev.filter(e => e.art !== 'futter' && e.ts > jetzt - 24 * HOUR && e.ts <= jetzt).map(e => ({ ts: e.ts, art: e.art === 'verloren' ? 'fehl' : e.art, neu: !!(feier && feier.id === e.id) })),
      fische: z.fische, bisse: z.bisse, letzterBiss: biss.length ? biss[biss.length - 1].ts : null,
      wx, wxText: wx ? '' : bw === undefined && ort ? 'Wetter wird geholt …' : '',
      art: [ev.length, z.fische, z.bisse, wx ? [wx.temp, wx.hpa, wx.trend, wx.windName, wx.windKmh].join(',') : bw === undefined ? 'kommt' : 'ohne', fz.zeiten.join(';'), auf, lake ? lake.id : ''].join('|')
    };
    const warSeit = Math.max(1, jetzt - s.startTs);
    return {
      liveRef: el => { this._live = el; this.malen(false); },
      liveAria: `Ansitz-Uhr: ${alDauer(jetzt - s.startTs)} Stunden am Wasser, ${z.fische} ${z.fische === 1 ? 'Fisch' : 'Fische'}, ${z.bisse} ${z.bisse === 1 ? 'Biss' : 'Bisse'}`,
      tippRef: el => alTippen(el),
      kEmo: emo, kAria: 'Krisiu-Assistent öffnen – Krisiu ' + txt + ', er ist am Wasser',
      dauer: dauer(jetzt - s.startTs),
      seeName: lake ? lake.name : 'Ansitz',
      // Chancen heute: Sterne in der Ampel-Farbe wie auf dem Start, darunter das Beißfenster mit Countdown. Solange das Wetter kommt: „Wetter wird geholt“.
      sterne: alSterne(n), sterneKlasse: an ? 'al-st an' : 'al-st',
      sterneAria: n ? n + ' von 5 Sternen' : 'Wetter wird geholt',
      chancenAria: n ? `Chancen heute: ${n} von 5 Sternen. ${ch.titel || ''}. Antippen für alle Werte des Tages und warum.` : 'Chancen heute: Wetter wird geholt',
      chStand: ch.stand || 'ohne', chStil: alChStil(an), chFarbe: an ? '#00FF5E' : '#ece8dc',
      chTitel: ch.titel || (bw === undefined ? 'Wetter wird geholt …' : 'Kein Wetter für heute'), chUnter: ch.unter || '',
      chHatBalken: ch.breite != null, chBreite: Math.round((ch.breite || 0) * 100) + '%', chBalken: an ? '#00FF5E' : '#6e6a60',
      uhrJetzt: uhrzeit(new Date()),
      toast: !!st.toast, toastText: st.toast || '', toastStil: alToastStil(true),
      frageAn: schritt === 'rute' || schritt === 'eintragen' || schritt === 'was', frageStil: alFrageStil(true), frageAria: schritt === 'was' ? 'Biss an Rute ' + nr : 'Fehlbiss speichern',
      schrittRute: schritt === 'rute', schrittEintragen: schritt === 'eintragen', schrittWas: schritt === 'was',
      nr,
      rutenWahl: Array.from({ length: Math.max(4, ...ruten.map(x => x.nr)) }, (_, i) => i + 1).map(k => {   // vier wie im Entwurf – bei mehr Ruten alle
        const r = ruten.find(x => x.nr === k), t = rutenText(r);
        return { nr: k, unter: t || 'noch nicht eingetragen', waehle: () => (t ? this.fehlbiss(k) : this.setState({ schritt: 'eintragen', nr: k })) };
      }),
      // Ruten live: je eingerichteter Rute eine Zeile – „liegt seit …“ oder der letzte Biss daran; Antippen fragt „was war?“
      rutenZeilen: ruten.filter(eingerichtet).map(r => {
        const liegt = Math.max(s.startTs, r.seit ? Date.parse(r.seit) || 0 : 0), e = biss.filter(x => x.rod === 'Rute ' + r.nr && x.ts >= liegt).pop();
        const seit = e ? (e.art === 'fang' ? 'Fang ' : e.art === 'fehl' ? 'Fehlbiss ' : 'Verloren ') + alUhr(e.ts) : 'liegt ' + alDauer(jetzt - liegt) + ' h';
        return { nr: r.nr, wo: rutenText(r), seit, stand: e ? (e.art === 'fang' ? 'fang' : 'fehl') : 'liegt', neu: e && jetzt - (e.neuAb || 0) < 60000 ? '1' : '',
          aria: `Rute ${r.nr}, ${rutenText(r)}, ${seit}. Antippen: Biss an dieser Rute eintragen.`, k: () => this.setState({ schritt: 'was', nr: r.nr }) };
      }),
      wasUnter: uhrzeit(new Date()) + ' Uhr' + (rutenText(ruten.find(x => x.nr === nr)) ? ' · ' + rutenText(ruten.find(x => x.nr === nr)) : ''),
      wasFang: () => go('Fang', nr + '~'), wasFehl: () => this.fehlbiss(nr), wasRute: () => go('RuteEinrichten', String(nr)),
      eingerichtetText: anzahl + ' eingerichtet',
      auswertungLink: '#/Auswertung/' + s.id,   // die Auswertung dieses (laufenden) Ansitzes, nicht des letzten beendeten
      beobNeuLink: '#/Beobachtung', beobText: (n => (n ? n + ' notiert' : 'Text, Foto, Sprache'))(z.eintraege.filter(e => e.type === 'beobachtung').length),
      // Was kommt · Wetter seit dem Start · Was bisher war
      hatKommt: kommt.length > 0, kommt: kommt.map((k, i) => ({ in: alDauer(k.ts - jetzt) + ' h', ik: k.ik, titel: k.titel, unter: k.unter, rand: i ? '1px solid #2e2e2e' : '0' })),
      hatWetter: !!wk, wLuft: wk ? wk.luft : '', wLuftSeit: wk ? wk.luftSeit : '', wDruck: wk ? wk.druck : '', wPfad: wk ? wk.pfad : 'M2 11H88', wFarbe: wk ? wk.farbe : '#a39f93', wDruckSeit: wk ? wk.druckSeit : '',
      wWind: wk ? wk.wind : '', wWindStil: wk ? wk.windStil : '', wWindSeit: wk ? wk.windSeit : '',
      hatWar: ev.length > 0, marken: ev.map(e => ({ art: e.art, stil: alMarkeStil((e.ts - s.startTs) / warSeit) })),
      warStart: 'Start ' + alUhr(s.startTs), warJetzt: 'Jetzt ' + alUhr(jetzt),
      war: ev.slice().reverse().slice(0, 6).map((e, i) => ({ art: e.art, zeit: alUhr(e.ts), text: e.text, link: e.link, rand: i ? '1px solid #2e2e2e' : '0' })),
      fehlbiss: () => this.setState({ schritt: 'rute' }),
      abbrechen: () => this.setState({ schritt: '' }),
      eintragen: async () => {
        const e = await fehlbissSpeichern(s, nr);
        if (e) sessionStorage.setItem('krisiu-toast', 'Rute ' + nr + ' eingetragen, Fehlbiss gespeichert');
        go('RuteEinrichten', nr + '~fehlbiss');
      },
      nurSpeichern: () => this.fehlbiss(nr),
      hinweis: st.hinweisRoh ? (() => {
        const h = st.hinweisRoh, [e, t] = STIMMUNG[h.art] || ['🙂', 'sagt'];
        const rot = ['sorge', 'genervt', 'unruhig', 'friert'].includes(h.art);
        if (h.spiel) return { stimmung: t + ' ' + e, wann: 'jetzt', text: h.text, ja: 'Spielen', nein: 'Nein danke', farbe: '#00FF5E' };
        if (h.schnell) return { stimmung: t + ' ' + e, wann: h.schnell.time.slice(11), text: h.text, ja: 'Fang', nein: 'Fehlbiss', farbe: '#00FF5E' };
        const [ja, nein] = knoepfe(Ansitz.thema(h), (h.schluessel || h.text) + '|' + d.s.id);
        return { stimmung: t + ' ' + e, wann: 'jetzt', text: h.text, ja, nein, farbe: rot ? '#ff1e1e' : '#00FF5E' };
      })() : null,
      hinweisJa: ev => {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        const hr = st.hinweisRoh || {};
        if (hr.schnell) { const nr = Number(String(hr.schnell.rod || '').replace(/\D/g, '')) || ''; return go('Fang', nr + '~' + hr.schnell.time.slice(11)); }
        this.hinweisWeg(hr.spiel ? 2 * 3600e3 : 1e12); if (hr.spiel) go('Spiel');
        if (Ansitz.thema(hr) === 'beobachten') go('Beobachtung');   // „Trag ich ein“ → gleich zur Beobachtung
      },
      hinweisSpaeter: async ev => {
        if (ev) { ev.preventDefault(); ev.stopPropagation(); }
        const hr = st.hinweisRoh || {};
        if (hr.schnell) { await sicher(() => entries.save(Object.assign({}, hr.schnell, { notes: null }))); this.zeige('Als Fehlbiss gespeichert'); return this.hinweisWeg(1e12); }
        const [, , wirkung] = knoepfe(Ansitz.thema(hr), (hr.schluessel || hr.text) + '|' + this.props.daten.s.id);
        const knopf = !!(ev && ev.target && ev.target.closest && ev.target.closest('a'));   // Tipp daneben = später, nicht weg
        this.hinweisWeg(hr.spiel ? 2 * 3600e3 : knopf && wirkung === 'weg' ? 1e12 : 45 * 60000);
      }
    };
  }
}

dcSeite(V, Ansitz, laden, { auch: ['ansitz'] });
