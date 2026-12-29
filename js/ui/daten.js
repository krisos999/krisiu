// Daten für die Oberfläche: laufender Ansitz, Wetter jetzt, Chancen nach Faustregeln, Krisius Stimmung.

import { lakes, sessions, entries, settings, entriesOfSession } from '../core/repo.js';
import { sag } from '../core/krisiu-texte.js';
import { fetchPoint, loadHours } from '../core/weather.js';
import { sunTimes, moonAt } from '../core/astro.js';
import { tagesWerte, tagesSterne, beissfenster } from './analyse.js';
import { toLocalIso, parseLocal, isNum, DAY, HOUR, compass } from '../core/util.js';
import { seeOrdnung } from '../core/seen.js';

export const jetzt = () => toLocalIso(new Date());
/** Zeitpunkt aus einer gewählten Uhrzeit ("HH:MM"). Ohne Uhrzeit: jetzt. Liegt die Uhrzeit heute noch in der Zukunft
 *  (nach Mitternacht „23:50“ eingetragen), ist gestern gemeint – sonst ließe sich ein Nachtfang nicht nachtragen. */
export function zeitpunkt(hhmm) {
  const j = jetzt();
  if (!/^\d\d:\d\d$/.test(hhmm || '')) return j;
  const heute = j.slice(0, 11) + hhmm, d = parseLocal(heute);
  if (!d || d.getTime() <= Date.now() + 10 * 60000) return heute;
  d.setDate(d.getDate() - 1);
  return toLocalIso(d);
}

export async function alleSeen() {
  return (await lakes.list()).sort(seeOrdnung);
}
export async function laufenderAnsitz() {
  const s = (await sessions.list()).filter(x => x.endTs == null).sort((a, b) => b.startTs - a.startTs);
  return s[0] || null;
}
export async function beendeteAnsitze() {
  return (await sessions.list()).filter(x => x.endTs != null).sort((a, b) => b.startTs - a.startTs);
}
/** Ansitz löschen: Löschmarke für den Ansitz und alle seine Einträge (Fänge, Bisse, Notizen). */
export async function ansitzLoeschen(s) {
  for (const e of await eintraegeVon(s)) await entries.remove(e.id);
  return sessions.remove(s.id);
}
export async function eintraegeVon(s) {
  return entriesOfSession(s, await entries.list()).sort((a, b) => a.ts - b.ts);
}
export async function zahlen(s) {
  const e = await eintraegeVon(s);
  const fische = e.filter(x => x.type === 'fang').length;
  const fehl = e.filter(x => x.type === 'fehlbiss').length;
  const verloren = e.filter(x => x.type === 'verloren').length;
  // Ansitze ohne Uhrzeiten (nachgetragen) tragen ihre Zahlen direkt
  return {
    eintraege: e,
    fische: Math.max(fische, s.fishCount || 0),
    bisse: Math.max(fische + fehl + verloren, s.bitesCount || 0),
    futterKg: (s.feedings || []).reduce((sum, f) => sum + (f.kg || 0), 0)
  };
}

/** Ruten eines Ansitzes; ältere Ansitze ohne Angaben bekommen leere Ruten nach der Anzahl. */
export function rutenVon(s) {
  const r = Array.isArray(s.rodSetups) ? s.rodSetups : [];
  if (r.length) return r;
  return Array.from({ length: s.rods || 2 }, (_, i) => ({ nr: i + 1 }));
}

/* ---------- Wetter jetzt (mit Zwischenspeicher für ohne Netz) ---------- */
export async function wetterJetzt(lake, { frisch = false } = {}) {
  if (!lake || !isNum(lake.lat)) return { wx: null, grund: 'ohne-ort' };
  const key = 'wx:' + lake.id;
  const alt = await settings.get(key);
  if (!frisch && alt && Date.now() - alt.at < 20 * 60000) return { wx: alt.wx, at: alt.at };
  if (navigator.onLine === false) return { wx: alt ? alt.wx : null, at: alt && alt.at, grund: 'offline' };
  try {
    const wx = await fetchPoint(lake.lat, lake.lon, Date.now());
    await settings.set(key, { at: Date.now(), wx });
    return { wx, at: Date.now() };
  } catch (err) {
    return { wx: alt ? alt.wx : null, at: alt && alt.at, grund: 'fehler' };
  }
}

/* ---------- Chancen nach Faustregeln (Beißzeiten-Methodik, noch nicht an eigenen Fängen geprüft) ---------- */
export function chancen(wx) {
  if (!wx) return null;
  let p = 2; const plus = [], minus = [];   // Grundwert 2 wie tagesSterne (29.11.)
  if (isNum(wx.pressure3h)) {
    if (wx.pressure3h <= -0.5) { p += 1; plus.push('Druck fällt'); }
    else if (wx.pressure3h >= 0.8) { p -= 1; minus.push('Druck steigt'); }
  }
  if (isNum(wx.nightMinC)) {
    if (wx.nightMinC < 0) { p -= 1; minus.push('Frostnacht'); }
    else if (wx.nightMinC >= 4) { p += 0.5; plus.push('milde Nacht'); }
  }
  if (wx.windDir) {
    if (['S', 'SW', 'W'].includes(wx.windDir)) { p += 0.5; plus.push('Wind ' + wx.windDir); }
    else if (['N', 'NO', 'O'].includes(wx.windDir) && (wx.windKmh || 0) >= 8) { p -= 0.5; minus.push('Wind ' + wx.windDir); }
  }
  if (isNum(wx.cloudPct) && wx.cloudPct >= 70) { p += 0.5; plus.push('bedeckt'); }
  if (isNum(wx.precipMm) && wx.precipMm > 0 && wx.precipMm < 3) { p += 0.5; plus.push('leichter Regen'); }
  const sterne = Math.max(1, Math.min(5, Math.round(p)));
  return { sterne, plus, minus };
}

/* ---------- Krisiu: Stimmung und Hinweise (feste Regeln) ---------- */
export const STIMMUNG = {
  happy: ['😄', 'ist happy', 'gruen'], vermisst: ['🥺', 'vermisst das Wasser', ''], unruhig: ['😬', 'wird unruhig', ''],
  genervt: ['😤', 'ist genervt', 'rot'], zufrieden: ['😌', 'ist zufrieden', 'gruen'], hallo: ['👋', 'sagt Hallo', ''],
  langweilt: ['🥱', 'langweilt sich', ''], daumen: ['🤞', 'drückt die Daumen', 'gruen'], sorge: ['😟', 'macht sich Sorgen', ''], friert: ['🥶', 'friert mit', ''], freut: ['🎉', 'freut sich mit', 'gruen']
};

/** Grundstimmung für Start und Lasche. Der Satz wechselt von Tag zu Tag (10 Fassungen je Lage, siehe core/krisiu-texte.js). */
export async function krisiuLage() {
  const lauf = await laufenderAnsitz();
  const fertig = await beendeteAnsitze();
  const heute = new Date().toDateString();
  if (!(await lakes.list()).length) return { art: 'hallo', text: sag('lage.hallo', {}, heute) };
  if (lauf) return { art: 'happy', text: sag('lage.happy', {}, lauf.id) };
  if (!fertig.length) return { art: 'daumen', text: sag('lage.erster', {}, heute) };
  const letzte = fertig[0];
  const tage = Math.floor((Date.now() - letzte.endTs) / DAY);
  const zwei = fertig.slice(0, 2);
  if (zwei.length === 2) {
    const z = await Promise.all(zwei.map(zahlen));
    if (z.every(x => x.fische === 0) && tage < 7) return { art: 'genervt', text: sag('lage.zweimalNix', {}, heute) };
  }
  if (tage >= 30) return { art: 'unruhig', text: sag('lage.monat', { tage }, heute), tage };
  if (tage >= 14) return { art: 'unruhig', text: sag('lage.unruhig', { tage }, heute), tage };
  if (tage >= 7) return { art: 'vermisst', text: sag('lage.vermisst', { tage }, heute), tage };
  return { art: 'zufrieden', text: tage === 0 ? sag('lage.zufriedenHeute', {}, letzte.id) : sag('lage.zufrieden', { vor: `vor ${tage} ${tage === 1 ? 'Tag' : 'Tagen'}` }, heute), tage };
}

/** Hinweise beim laufenden Ansitz. Jeder sagt, worauf er beruht. Die Tatsachen sind immer dieselben, der Satz wechselt
 *  (10 Fassungen je Hinweis); für denselben Anlass bleibt er stehen, damit er nicht bei jedem Blick springt. */
export async function krisiuHinweise(s, lake, wx) {
  const out = [];
  const now = new Date();
  const anlass = (s ? s.id : '') + '|' + now.toDateString(), halb = anlass + (now.getHours() < 12 ? '|vm' : '|nm');
  // schluessel = woran die Ansitz-Seite merkt, dass ein Hinweis schon weggetippt ist. Er hängt am Thema, nicht am Wortlaut –
  // sonst käme „In 25 Minuten …“ eine Minute später als „In 24 Minuten …“ wieder (und jede andere Fassung auch).
  const tag = now.toDateString(), halbTag = tag + (now.getHours() < 12 ? '|vm' : '|nm');
  const komma = v => String(v).replace('.', ',');
  if (lake && isNum(lake.lat)) {
    const sun = sunTimes(now, lake.lat, lake.lon);
    if (sun && sun.sunset != null) {
      const set = new Date(sun.sunset);
      const bis = (set - now) / 60000;
      sun.set = String(set.getHours()).padStart(2, '0') + ':' + String(set.getMinutes()).padStart(2, '0');
      if (bis > 0 && bis <= 40) out.push({ art: 'daumen', schluessel: 'dunkel:' + tag, text: sag('hinweis.dunkel', { min: Math.round(bis) }, anlass), grund: `Sonnenuntergang ${sun.set} · deine Regel` });
      if (bis < 0 && bis > -90) out.push({ art: 'happy', schluessel: 'nachDunkel:' + tag, text: sag('hinweis.nachDunkel', {}, anlass), grund: 'deine Regel' });
    }
  }
  // Vorhersage der nächsten Stunden (gleicher Abruf wie „Chancen heute“, bleibt gemerkt): Regen, Winddreher, Beißfenster, Mond, Morgen
  if (lake && isNum(lake.lat)) {
    const t0 = new Date(now); t0.setHours(0, 0, 0, 0);
    const d = await stundenFuer(lake, t0.getTime() - DAY - 4 * HOUR, t0.getTime() + DAY + HOUR).catch(() => ({ hours: [] }));
    const H = (d.hours || []).filter(h => isNum(h.t)).sort((a, b) => a.t - b.t), ms = now.getTime();
    const ix = H.findIndex(h => h.t <= ms && ms < h.t + HOUR);
    const hh = n => String(n).padStart(2, '0');
    if (ix >= 0) {
      const jetztH = H[ix];
      const regen = H.slice(ix + 1, ix + 4).find(h => isNum(h.precipMm) && h.precipMm >= 0.3);
      if (regen && !(isNum(jetztH.precipMm) && jetztH.precipMm >= 0.2)) {
        const min = (regen.t - ms) / 60000;
        if (min > 0 && min <= 150) out.push({ art: 'sorge', schluessel: 'regenKommt:' + regen.t, text: sag('hinweis.regenKommt', { wann: min <= 40 ? 'gleich' : min <= 90 ? 'in etwa einer Stunde' : 'in etwa zwei Stunden' }, regen.t) });
      }
      const spaeter = H[ix + 3], GRUPPE = { N: 'NO', NO: 'NO', O: 'SO', SO: 'SO', S: 'SW', SW: 'SW', W: 'NW', NW: 'NW' };
      const WORT = { N: 'Nord', NO: 'Nordost', O: 'Ost', SO: 'Südost', S: 'Süd', SW: 'Südwest', W: 'West', NW: 'Nordwest' };
      if (spaeter && isNum(jetztH.windDeg) && isNum(spaeter.windDeg) && (jetztH.windKmh || 0) >= 8 && (spaeter.windKmh || 0) >= 8) {
        const a = compass(jetztH.windDeg), b = compass(spaeter.windDeg);
        if (a && b && GRUPPE[a] !== GRUPPE[b]) out.push({ art: 'daumen', schluessel: 'windDreht:' + tag + ':' + b, text: sag('hinweis.windDreht', { nach: WORT[b], uhr: hh(new Date(spaeter.t).getHours()) }, tag + b) });
      }
    }
    const t = tagesWerte(H, t0.getTime()), v = tagesWerte(H, t0.getTime() - DAY), b = t ? tagesSterne(t, v, lake.art) : null, f = t && b ? beissfenster(t, b) : null;
    const m = f && /^(\d{1,2}) bis \d{1,2} Uhr/.exec(f.zeit);
    if (m) {
      const min = (t0.getTime() + Number(m[1]) * HOUR - ms) / 60000;
      if (min > 0 && min <= 30) out.push({ art: 'daumen', schluessel: 'fenster:' + tag, text: sag('hinweis.fenster', { min: Math.round(min), zeit: f.zeit.split(' und ')[0] }, anlass) });
    }
    if (now.getHours() >= 15) {
      const mond = moonAt(t0.getTime() + 22 * HOUR);
      if (mond.illum >= 0.97) out.push({ art: 'happy', schluessel: 'vollmond:' + tag, text: sag('hinweis.vollmond', {}, anlass) });
      else if (mond.illum <= 0.03) out.push({ art: 'happy', schluessel: 'neumond:' + tag, text: sag('hinweis.neumond', {}, anlass) });
    }
    const sonne = sunTimes(now, lake.lat, lake.lon);
    if (sonne && sonne.sunrise != null) {
      const min = (sonne.sunrise - ms) / 60000;
      if (min > 0 && min <= 40) out.push({ art: 'happy', schluessel: 'morgen:' + tag, text: sag('hinweis.morgen', { min: Math.round(min) }, anlass) });
    }
  }
  if (wx) {
    if (isNum(wx.pressure3h) && wx.pressure3h <= -0.5) out.push({ art: 'daumen', schluessel: 'druckFaellt:' + halbTag, text: sag('hinweis.druckFaellt', {}, halb), grund: `Wetter jetzt · ${komma(wx.pressure3h)} hPa in 3 h` });
    if (isNum(wx.pressure3h) && wx.pressure3h >= 1) out.push({ art: 'sorge', schluessel: 'druckSteigt:' + halbTag, text: sag('hinweis.druckSteigt', {}, halb), grund: 'Wetter jetzt · Faustregel' });
    if (isNum(wx.nightMinC) && wx.nightMinC < 0) out.push({ art: 'friert', schluessel: 'frost', text: sag('hinweis.frost', { grad: komma(wx.nightMinC) }, anlass), grund: 'Wetter · Nacht davor' });
    if (isNum(wx.tempC) && wx.tempC >= 28) out.push({ art: 'sorge', schluessel: 'hitze', text: sag('hinweis.hitze', { grad: Math.round(wx.tempC) }, anlass), grund: 'Wetter jetzt' });
    if (isNum(wx.gustKmh) && wx.gustKmh >= 60) out.push({ art: 'sorge', schluessel: 'sturm:' + tag, text: sag('hinweis.sturm', { boeen: Math.round(wx.gustKmh) }, anlass), grund: 'Wetter jetzt' });
  }
  if (s) {
    const z = await zahlen(s);
    const fehl = z.eintraege.filter(e => e.type === 'fehlbiss');
    if (fehl.length && Date.now() - fehl[fehl.length - 1].ts < 2 * HOUR && fehl[fehl.length - 1].notes !== 'Schnell-Biss (offen)') out.push({ art: 'daumen', schluessel: 'fehlbiss:' + fehl[fehl.length - 1].ts, ts: fehl[fehl.length - 1].ts, text: sag('hinweis.fehlbiss', {}, fehl[fehl.length - 1].ts), grund: 'dein Fehlbiss um ' + fehl[fehl.length - 1].time.slice(11) });
    const fang = z.eintraege.filter(e => e.type === 'fang');
    if (fang.length && Date.now() - fang[fang.length - 1].ts < HOUR) {
      const art = fang[fang.length - 1].species || '';
      const zum = art ? (/(schleie|brasse|karausche|barbe|forelle|rotfeder)$/i.test(art) ? ' zur ' : ' zum ') + art : '';
      out.push({ art: 'freut', schluessel: 'fang:' + fang[fang.length - 1].ts, ts: fang[fang.length - 1].ts, text: sag('hinweis.fang', { zum, art: art || 'Fisch' }, fang[fang.length - 1].ts), grund: 'dein Fang um ' + fang[fang.length - 1].time.slice(11) });
    }
    const ohne = (Date.now() - s.startTs) / HOUR;
    if (!z.bisse && ohne >= 24) out.push({ art: 'unruhig', schluessel: 'ohne24', text: sag('hinweis.ohne24', {}, anlass), grund: 'dein Ansitz · Faustregel' });
    else if (!z.bisse && ohne >= 6) out.push({ art: 'unruhig', schluessel: 'ohne6', text: sag('hinweis.ohne6', {}, anlass), grund: 'dein Ansitz' });
    else if (!z.bisse && ohne >= 4) out.push({ art: 'unruhig', schluessel: 'koederCheck', text: sag('hinweis.koederCheck', {}, anlass) });
    if (ohne >= 1.25 && !z.eintraege.some(e => e.type === 'beobachtung')) out.push({ art: 'daumen', schluessel: 'beobachten', text: sag('hinweis.beobachten', {}, anlass) });
  }
  return out;
}

/* ---------- Stundenwerte für Auswertung und Planung (vergangene Zeiträume bleiben auf dem Gerät) ---------- */
export async function stundenFuer(lake, fromMs, toMs, { merken = true } = {}) {
  if (!lake || !isNum(lake.lat)) return { hours: [], grund: 'ohne-ort' };
  const key = 'std:' + lake.id + ':' + Math.floor(fromMs / HOUR) + ':' + Math.ceil(toMs / HOUR);
  const alt = await settings.get(key);
  if (alt && (alt.fertig || Date.now() - alt.at < 30 * 60000)) return alt.data;
  if (navigator.onLine === false) return alt ? alt.data : { hours: [], grund: 'offline' };
  try {
    const d = await loadHours(lake.lat, lake.lon, fromMs, toMs);
    const data = { hours: d.hours.map(x => ({ t: x.t, tempC: x.tempC, pressureHpa: x.pressureHpa, windKmh: x.windKmh, gustKmh: x.gustKmh, windDeg: x.windDeg, cloudPct: x.cloudPct, precipMm: x.precipMm, sichtM: x.sichtM, art: x.art, measured: x.measured })), quelle: d.provider };
    const fertig = toMs < Date.now() - 6 * HOUR && data.hours.every(x => x.measured);
    if (merken) await settings.set(key, { at: Date.now(), fertig, data });
    return data;
  } catch (err) {
    return alt ? alt.data : { hours: [], grund: 'fehler', fehler: err.message };
  }
}
