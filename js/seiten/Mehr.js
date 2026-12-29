// 0b · Mehr, 0c · Neues Gewässer, 0d · Noch keine Karte – 1:1 wie Entwurf.
import VM from '../vorlagen/Mehr.js';
import macheM from '../vorlagen/Mehr.logik.js';
import VN from '../vorlagen/GewaesserNeu.js';
import macheN from '../vorlagen/GewaesserNeu.logik.js';
import VK from '../vorlagen/KeineKarte.js';
import macheK from '../vorlagen/KeineKarte.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { lakes, entries, mapOf, spotsOf, settings } from '../core/repo.js';
import { istStartdatei, importStart, startText } from '../core/startdatei.js';
import { istPaket, paketEinlesen } from '../core/karte3d.js';
import { exportData, importData, toCsv, handOut, sicherungGemerkt } from '../core/backup.js';
import { installState, promptInstall } from '../core/pwa.js';
import { syncWeather } from '../core/weather-sync.js';
import { getPosition } from '../core/geo.js';
import { kartePrivat, istEingebaut, seeInhalt, seeLoeschen } from '../core/seen.js';
import { halten, OHNE } from '../ui/halten.js';
import { APP_NAME, APP_VERSION } from '../core/version.js';
import { go, toast, sicher, zurueckZu } from '../ui/app.js';
import { aufzaehlen } from '../core/util.js';
import { jetzt, alleSeen, laufenderAnsitz } from '../ui/daten.js';
import * as M from '../core/mitteilungen.js';
import { auswahl } from './Fang.js';

const ART = { weiher: 'Weiher', baggersee: 'Baggersee', fluss: 'Fluss' };
/** „Letzte Sicherung: vor 12 Tagen (13.12.).“ – nach Kalendertagen, nicht nach Stunden. */
export function sicherungSatz(ts, jetztMs = Date.now()) {
  if (!ts) return 'Noch keine Sicherung – deine Daten liegen nur auf diesem Handy.';
  const tag = ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const n = Math.round((tag(jetztMs) - tag(ts)) / 86400000), d = new Date(ts);
  return 'Letzte Sicherung: ' + (n <= 0 ? 'heute' : n === 1 ? 'gestern' : 'vor ' + n + ' Tagen (' + d.getDate() + '.' + (d.getMonth() + 1) + '.)') + '.';
}

/** Datei wählen und einlesen: Startdatei (Karten, Spots) oder Sicherung. Liefert den Text für die Meldung. */
export function dateiEinlesen(fertig, { nurStart = false } = {}) {
  auswahl('file', { accept: '.json,application/json,.zip,application/zip' }, async f => {
    if (!f) return;
    if (await istPaket(f)) {                                       // 3D-Kartenpaket (krisiu-3d-acw.zip …)
      toast('Kartenpaket wird eingelesen …', { ms: 2500 });
      const r = await sicher(() => paketEinlesen(f));
      if (r) fertig('3D-Karte ' + r.see + ' eingelesen (' + String(r.mb).replace('.', ',') + ' MB). Du findest sie unter „Maps“.');
      return;
    }
    const d = await sicher(async () => { try { return JSON.parse(await f.text()); } catch (e) { throw new Error('Die Datei ist nicht lesbar.'); } });
    if (!d) return;
    if (istStartdatei(d)) {
      const r = await sicher(() => importStart(d));
      if (r) { syncWeather(); fertig('Startdatei eingelesen: ' + startText(r)); }
      return;
    }
    if (nurStart) return toast('Das ist keine Krisiu-Startdatei (krisiu-start.json).', { fehler: true });
    const r = await sicher(() => importData(d));
    if (r) { syncWeather(); fertig(`Eingelesen: ${r.added} neu, ${r.updated} geändert, ${r.skipped} unverändert`); }
  });
}

/* ---------- Mehr ---------- */
const FARBE = () => (window.krisiuFarbe ? window.krisiuFarbe.lesen() : 'dunkel');
const F_AN = "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer";
const F_AUS = "display: flex; align-items: center; justify-content: center; height: 52px; box-sizing: border-box; border-radius: 10px; border: 1px solid #444444; background: #141414; color: #ece8dc; font: 600 19px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer";

class Mehr extends macheM(DCLogic) {
  async neu(text) { this.props.daten = await this.props.neuLaden(); this.forceUpdate(); if (text) toast(text, { ms: 6000 }); }
  /** Selbst angelegtes Gewässer löschen – nach Rückfrage, mit allem, was daran hängt. Nicht während dort ein Ansitz läuft. */
  async seeWeg(l) {
    const lauf = await laufenderAnsitz();
    if (lauf && lauf.lakeId === l.id) return toast('Am ' + l.short + ' läuft gerade ein Ansitz. Erst beenden, dann löschen.', { fehler: true, ms: 4200 });
    const n = await seeInhalt(l.id), w = (k, eins, mehr) => (n[k] ? n[k] + ' ' + (n[k] === 1 ? eins : mehr) : null);
    const mit = [w('sessions', 'Ansitz', 'Ansitze'), w('entries', 'Eintrag (Fang, Biss, Notiz)', 'Einträge (Fänge, Bisse, Notizen)'), w('spots', 'Spot', 'Spots'),
      n.maps ? 'die Karte' : null, w('fish', 'Fisch-Steckbrief', 'Fisch-Steckbriefe'), w('plaene', 'Ruten-Plan', 'Ruten-Pläne')].filter(Boolean);
    const frage = l.name + (l.name.toUpperCase() === l.short ? '' : ' (' + l.short + ')') + ' löschen?' +
      (mit.length ? ' Mit weg gehen: ' + mit.join(', ') + '.' : ' Es hängen keine Ansitze, Fänge oder Spots daran.');
    if (mit.length && !window.confirm(frage)) return;            // nach Halten + Mülleimer fragt die App nur noch, wenn mehr mitgeht
    if (await sicher(() => seeLoeschen(l.id))) this.neu(l.short + ' gelöscht.');
  }
  extra() {
    const d = this.props.daten, S = this.stile(), halt = f => ev => { if (ev && ev.preventDefault) ev.preventDefault(); f(); };
    const mit = d.seen.filter(l => l.privat);   // Startdatei eingelesen = Spots, Tiefen oder Kanten sind da
    const an = !!(d.server && M.erlaubnis() === 'granted');
    return {
      zurueckLink: zurueckZu('Mehr', '#/Main'),
      seen: d.seen.map(l => Object.assign({ kurz: l.short, name: l.name, info: [ART[l.art], l.lat != null ? 'Wetter ✓' : 'ohne Lage – kein Wetter', l.karte ? 'Karte ✓' : 'ohne Karte', l.spots ? l.spots + ' Spots' : null].filter(Boolean).join(' · ') }, istEingebaut(l) ? OHNE : halten(this, 'see:' + l.id, () => this.seeWeg(l)))),
      hatLoeschbar: d.seen.some(l => !istEingebaut(l)),
      startTitel: mit.length ? 'Eingelesen ✓ – Spots und Tiefen für ' + aufzaehlen(mit.map(l => l.short)) : 'Noch nicht eingelesen',
      startRand: mit.length ? '#00FF5E' : '#444444', startKnopf: mit.length ? S.grau : S.rot,
      einlesen: halt(() => dateiEinlesen(t => this.neu(t))),
      sichern: halt(async () => { const b = await sicher(() => exportData({ photos: true })); if (!b) return; const wie = await sicher(() => handOut('krisiu-sicherung-' + jetzt().slice(0, 10) + '.json', JSON.stringify(b), 'application/json'));
        if (wie === 'downloaded' || wie === 'shared') { await sicherungGemerkt(); await this.neu(); }   // erst jetzt zählt sie als „Letzte Sicherung“
        if (wie === 'downloaded') toast('Sicherung gespeichert – sie liegt bei deinen Downloads (krisiu-sicherung-' + jetzt().slice(0, 10) + '.json).', { ms: 6000 }); else if (wie === 'shared') toast('Sicherung weitergegeben ✓'); }),
      csv: halt(async () => { const c = toCsv(await entries.list(), await lakes.list({ withDeleted: true })); const wie = await sicher(() => handOut('krisiu-eintraege-' + jetzt().slice(0, 10) + '.csv', c, 'text/csv')); if (wie === 'downloaded') toast('Tabelle gespeichert – sie liegt bei deinen Downloads.', { ms: 5000 }); }),
      sicherungText: sicherungSatz(d.letzte),
      pushInfo: an ? 'An ✓ – welche Meldungen kommen, stellst du im Beißphasen-Wecker ein.'
        : 'Biss- und Sprechen-Mitteilung gehen auch so. Für Wecker, Front-Warnung und „daheim melden“: Adresse deines Cloudflare-Servers eintragen.',
      // Farben: hell (Sand) oder dunkel – js/ui/farben.js merkt sich die Wahl und lädt die App neu
      farbeHellAn: FARBE() === 'hell', farbeDunkelAn: FARBE() === 'dunkel', farbeHellStil: FARBE() === 'hell' ? F_AN : F_AUS, farbeDunkelStil: FARBE() === 'dunkel' ? F_AN : F_AUS,
      farbeHell: () => { if (FARBE() !== 'hell') window.krisiuFarbe.setzen('hell'); }, farbeDunkel: () => { if (FARBE() !== 'dunkel') window.krisiuFarbe.setzen('dunkel'); },
      server: d.server || '', pushAn: an, pushKnopf: an ? 'Neu verbinden' : 'Mitteilungen einschalten', pushStil: an ? S.grau : S.rot,
      pushEin: halt(async () => {
        const feld = document.getElementById('server'), url = (feld ? feld.value : '').trim();
        if (!/^https:\/\/\S+\.\S+/.test(url)) { toast('Erst die Adresse deines Krisiu-Servers eintragen (beginnt mit https://).', { fehler: true }); if (feld) feld.focus(); return; }
        if (await sicher(() => M.einschalten(url))) this.neu('Mitteilungen sind an ✓');
      }),
      pushTest: halt(async () => { const r = await sicher(() => M.testSchicken()); if (r) toast(r.ok ? 'Test verschickt – gleich kommt die Mitteilung.' : 'Der Server hat nicht geantwortet.'); }),
      pushAus: halt(async () => { await sicher(() => M.ausschalten()); this.neu('Mitteilungen sind aus.'); }),
      appInfo: d.inst.standalone ? 'Installiert ✓' : d.inst.canPrompt ? 'Krisiu als App auf den Startbildschirm legen:' : d.inst.platform === 'ios' ? 'Installieren: in Safari auf „Teilen“ und dann „Zum Home-Bildschirm“.' : 'Installieren: im Browser-Menü ⋮ „App installieren“ oder „Zum Startbildschirm hinzufügen“.',
      kannInstall: !d.inst.standalone && d.inst.canPrompt, installieren: halt(async () => { await promptInstall(); this.neu(); }),
      version: `${APP_NAME} ${APP_VERSION} · Wetter: Deutscher Wetterdienst über Bright Sky, Ersatz Open-Meteo (CC BY 4.0) · Krisiu mit festen Regeln`,
      technik: halt(() => go('technik'))
    };
  }
}
dcSeite(VM, Mehr, async () => {
  const seen = [];
  for (const l of await alleSeen()) { const m = await mapOf(l.id), n = (await spotsOf(l.id)).length; seen.push(Object.assign({}, l, { karte: !!m, spots: n, privat: n > 0 || kartePrivat(m) })); }
  return { seen, server: await M.serverHolen(), inst: installState(), letzte: await settings.get('lastBackupAt') };
}, { auch: ['einstellungen', 'mehr'] });

/* ---------- Neues Gewässer ---------- */
class GewaesserNeu extends macheN(DCLogic) {
  extra(st, art) {
    const wert = id => ((document.getElementById(id) || {}).value || '').trim();
    return {
      hier: async ev => {
        if (ev) ev.preventDefault();
        try { const p = await getPosition(); document.getElementById('glat').value = p.lat.toFixed(5).replace('.', ','); document.getElementById('glon').value = p.lon.toFixed(5).replace('.', ','); toast('Standort übernommen (± ' + p.accuracyM + ' m)'); }
        catch (err) { toast(err.message, { fehler: true }); }
      },
      // Zurück/Abbrechen: dahin, woher du kamst (Seewahl beim Angeln starten, Nachtragen, Planen …), sonst Mehr
      zurueck: ev => { if (history.length > 1) { if (ev) ev.preventDefault(); history.back(); } },
      speichern: async ev => {
        if (ev) ev.preventDefault();
        const l = await sicher(() => lakes.save({ name: wert('gname'), short: wert('gkurz'), lat: wert('glat'), lon: wert('glon'), art: ['weiher', 'baggersee', 'fluss'][art] }));
        if (!l) return;
        toast(l.name + ' angelegt'); syncWeather();
        if (this.props.param === 'start') go('Gewaesser');          // kam von „Angeln starten“: gleich weiter
        else if (history.length > 1) history.back(); else go('Mehr');
      }
    };
  }
}
dcSeite(VN, GewaesserNeu, async () => ({}));

/* ---------- Noch keine Karte ---------- */
class KeineKarte extends macheK(DCLogic) {
  extra() {
    const d = this.props.daten;
    return {
      text: `Für ${d.lake ? d.lake.name : 'dieses Gewässer'} ist noch keine Karte auf dem Handy.`,
      pille: d.platz ? 'Angelplatz' : 'Rute ' + d.nr + ' · Spot', zurueckLink: d.platz ? '#/Ruten' : '#/RuteEinrichten/' + d.nr,
      einlesen: ev => { if (ev) ev.preventDefault(); dateiEinlesen(t => { toast(t, { ms: 6000 }); location.replace('#/Spot/' + (d.platz ? 'platz' : d.nr + '~einrichten')); }, { nurStart: true }); }
    };
  }
}
dcSeite(VK, KeineKarte, async param => {
  const s = await laufenderAnsitz(); if (!s) return null;
  const platz = param === 'platz', nr = platz ? null : Number(String(param || '').split('~')[0]) || 1;
  return { lake: await lakes.get(s.lakeId), platz, nr };
});
