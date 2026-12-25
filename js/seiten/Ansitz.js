// Ansitz läuft – 1:1 wie Entwurf Ansitz (mit Fehlbiss-Rutenfrage).
import V from '../vorlagen/Ansitz.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { on } from '../core/bus.js';
import { lakes, entries, settings } from '../core/repo.js';
import { syncWeather } from '../core/weather-sync.js';
import { go, sicher, uhrzeit, datumKurz, dauer } from '../ui/app.js';
import { jetzt, laufenderAnsitz, zahlen, rutenVon, wetterJetzt, krisiuHinweise, STIMMUNG } from '../ui/daten.js';
import { tagesBewertung, fensterKurz } from './wetter.js';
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

/** Zweite Zeile unter den Zahlen: „Letzter Biss 21:54 · Rute 1“ (Fang, Fehlbiss oder verlorener Fisch). Liegt er nicht heute, steht der Wochentag davor.
 *  Ohne Biss bleibt es bei der Rutenzahl. */
export function letzterBiss(eintraege, sonst, heute = jetzt().slice(0, 10)) {
  const e = (eintraege || []).filter(x => ['fang', 'fehlbiss', 'verloren'].includes(x.type)).sort((a, b) => b.ts - a.ts)[0];
  if (!e) return sonst;
  const tag = e.time.slice(0, 10) === heute ? '' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(e.ts).getDay()] + ' ';
  return '\nLetzter Biss ' + tag + e.time.slice(11, 16) + (e.rod ? ' · ' + e.rod : '');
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
    this.uhr = setInterval(() => this.forceUpdate(), 30000);
    this.aus = on('data', async () => { const d = await this.props.neuLaden(); if (d) { this.props.daten = d; this.forceUpdate(); } });
    if (this.props.daten.lake) tagesBewertung(this.props.daten.lake).then(bw => this.setState({ bw })).catch(() => this.setState({ bw: null }));
    else this.setState({ bw: null });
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
  componentWillUnmount() { clearTimeout(this.tTakt); window.removeEventListener('krisiu-erlaubnis', this.erl); clearInterval(this.mUhr); clearInterval(this.uhr); clearInterval(this.hUhr); clearTimeout(this._t); if (this.aus) this.aus(); }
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
    if (e) this.zeige('Fehlbiss an Rute ' + nr + ' um ' + e.time.slice(11) + ' gespeichert');
    else this.setState({ schritt: '' });
  }
  renderVals() {
    const d = this.props.daten;
    if (!d) return {};
    const st = this.state || {}, { s, lake, z } = d;
    const ruten = rutenVon(s);
    const n = st.bw && st.bw.b ? st.bw.b.sterne : 0;
    const schritt = st.schritt || '', nr = st.nr || 1;
    const [emo, txt] = STIMMUNG.happy;
    const anzahl = ruten.filter(eingerichtet).length;
    return {
      kEmo: emo, kAria: 'Krisiu-Assistent öffnen – Krisiu ' + txt + ', er ist am Wasser',
      dauer: dauer(Date.now() - s.startTs),
      seeName: lake ? lake.name : 'Ansitz',
      // Unter „Chancen heute“ steht das beste Beißfenster (25.12.: das Datum ist selbstverständlich). Solange das Wetter kommt: leer; ohne Wetter: das Datum.
      fenster: st.bw && st.bw.b && st.bw.fenster ? fensterKurz(st.bw.fenster) : st.bw === undefined ? '' : datumKurz(new Date()),
      sterne: sternFarben(n),
      sterneAria: n ? n + ' von 5 Sternen' : 'Wetter wird geholt',
      chancenAria: n ? `Chancen heute: ${n} von 5 Sternen. Antippen für alle Werte des Tages und warum.` : 'Chancen heute: Wetter wird geholt',
      uhrJetzt: uhrzeit(new Date()),
      toast: !!st.toast, toastText: st.toast || '',
      frageAn: schritt === 'rute' || schritt === 'eintragen',
      schrittRute: schritt === 'rute', schrittEintragen: schritt === 'eintragen',
      nr,
      rutenWahl: Array.from({ length: Math.max(4, ...ruten.map(x => x.nr)) }, (_, i) => i + 1).map(k => {   // vier wie im Entwurf – bei mehr Ruten alle
        const r = ruten.find(x => x.nr === k), t = rutenText(r);
        return { nr: k, unter: t || 'noch nicht eingetragen', waehle: () => (t ? this.fehlbiss(k) : this.setState({ schritt: 'eintragen', nr: k })) };
      }),
      eingerichtetText: anzahl + ' eingerichtet',
      auswertungLink: '#/Auswertung/' + s.id,   // die Auswertung dieses (laufenden) Ansitzes, nicht des letzten beendeten
      beobNeuLink: '#/Beobachtung', beobText: (n => (n ? n + ' notiert' : 'Text, Foto, Sprache'))(z.eintraege.filter(e => e.type === 'beobachtung').length),
      statsText: `${z.fische} ${z.fische === 1 ? 'Fisch' : 'Fische'} · ${z.bisse} ${z.bisse === 1 ? 'Biss' : 'Bisse'}` + letzterBiss(z.eintraege, ` · ${ruten.length} ${ruten.length === 1 ? 'Rute' : 'Ruten'}`),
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
