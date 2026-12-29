// 8 · Meine Fänge und 8a · Fangkarte – 1:1 wie Entwurf Faenge / FangKarte.
import VF from '../vorlagen/Faenge.js';
import VK from '../vorlagen/FangKarte.js';
import macheK from '../vorlagen/FangKarte.logik.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { isNum } from '../core/util.js';
import { lakes, entries } from '../core/repo.js';
import { seeOrdnung } from '../core/seen.js';
import { photosOf, removePhoto } from '../core/photos.js';
import { syncWeather } from '../core/weather-sync.js';
import { go, toast, sicher, zahl, datumKurz, zurueckZu } from '../ui/app.js';
import { halten } from '../ui/halten.js';
import { druckKlasse, tagesKlasse, regenKlasse } from '../ui/analyse.js';
import { fotoVon, wetterZeile, kandidaten } from '../ui/fische.js';

const kg = n => (isNum(n) ? zahl(n) + ' kg' : '');
const CHIP_AN = "height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 16px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer; white-space: nowrap";
const CHIP_AUS = CHIP_AN.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
/** Datum in der Liste: dieses Jahr „Mi 23.12.“, ältere Fänge mit Jahr „14.6.2025“ – die Liste zeigt alle Fänge, nicht nur die letzten. */
export function fangDatum(ts, jetztMs = Date.now()) {
  const d = new Date(ts);
  return d.getFullYear() === new Date(jetztMs).getFullYear() ? datumKurz(d) : d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
}
/** Kleines Foto für eine Zeile der Liste. Eigene Adresse je Bild, die beim Verlassen der Seite wieder freigegeben wird
 *  (fotoVon() hält nur die letzten 60 Bilder – zu wenig, seit die Liste alle Fänge zeigt). */
async function listenFoto(entryId) {
  const p = (await photosOf(entryId))[0], b = p && (p.thumb || p.blob);
  return b ? URL.createObjectURL(b) : null;
}
let seeGemerkt = null;   // gewähltes Gewässer bleibt, solange die App offen ist (z. B. nach dem Blick auf eine Fangkarte)
export function istRekord(e, alle) {
  const frueher = alle.filter(x => x.id !== e.id && x.lakeId === e.lakeId && x.type === 'fang' && x.species === e.species && isNum(x.weightKg) && x.ts < e.ts);
  return isNum(e.weightKg) && frueher.length > 0 && e.weightKg > Math.max(...frueher.map(x => x.weightKg));
}

class Faenge extends DCLogic {
  componentDidMount() {   // ohne Fang gibt es nichts zu teilen – das sagen, statt nichts zu tun
    this._k = ev => { const a = ev.target.closest && ev.target.closest('[data-seite="Faenge"] a[href="#/Faenge"]'); if (a) { ev.preventDefault(); this.zeige('Noch kein Fang eingetragen – nach dem ersten Fang kannst du ihn als Karte teilen.'); } };
    document.addEventListener('click', this._k);
    this._fotos = {}; this.fotosLaden();
  }
  componentWillUnmount() {
    document.removeEventListener('click', this._k);
    this._weg = true; Object.values(this._fotos || {}).forEach(u => { if (u) URL.revokeObjectURL(u); });
  }
  /** Lädt die kleinen Fotos nach, in Päckchen von oben nach unten – die Liste steht sofort da, die Bilder kommen dazu. */
  async fotosLaden() {
    const offen = this.props.daten.faenge.filter(x => !(x.e.id in this._fotos));
    for (let i = 0; i < offen.length; i += 12) {
      await Promise.all(offen.slice(i, i + 12).map(async x => {
        let u = null; try { u = await listenFoto(x.e.id); } catch (err) { u = null; }
        if (this._weg) { if (u) URL.revokeObjectURL(u); } else this._fotos[x.e.id] = u;
      }));
      if (this._weg) return;
      this.forceUpdate();
    }
  }
  /** Fang aus der Liste löschen (2 s halten → Mülleimer antippen), mit seinen Fotos. */
  async fangWeg(e) {
    const ok = await sicher(async () => { for (const p of await photosOf(e.id)) await removePhoto(p.id); await entries.remove(e.id); return true; });
    if (!ok) return;
    this.props.daten = await this.props.neuLaden(); this.forceUpdate(); toast((e.species || 'Fang') + ' gelöscht.');
  }
  renderVals() {
    const d = this.props.daten, letzter = d.faenge[0];
    const wahl = Math.max(0, d.seen.findIndex(l => l.id === seeGemerkt) + 1), see = wahl ? d.seen[wahl - 1] : null;
    const liste = see ? d.faenge.filter(x => x.e.lakeId === see.id) : d.faenge;   // alle Fänge (bis 0.55.0 nur die letzten 12)
    return {
      zurueckLink: zurueckZu('Faenge', '#/Main'),
      anzahl: liste.length + (liste.length === 1 ? ' Fang' : ' Fänge'),
      zeigSeen: d.seen.length > 1 && d.faenge.length > 0,
      seen: ['Alle'].concat(d.seen.map(l => l.short)).map((t, i) => ({ text: t, p: i === wahl, s: i === wahl ? CHIP_AN : CHIP_AUS, k: () => { seeGemerkt = i ? d.seen[i - 1].id : null; this.setState({ muell: null, drueckt: null }); } })),
      karteLink: letzter ? '#/FangKarte/' + letzter.e.id : '#/Faenge',
      erkennenLink: d.kandidat ? '#/Wiederfang/' + d.kandidat.id : letzter ? '#/Wiederfang/' + letzter.e.id : '#/Fische',
      hatFaenge: liste.length > 0,
      faenge: liste.map(x => Object.assign(halten(this, 'f:' + x.e.id, () => this.fangWeg(x.e)), { id: x.e.id, foto: (this._fotos && this._fotos[x.e.id]) || null, ohneFoto: !(this._fotos && this._fotos[x.e.id]), art: x.e.species, info: [x.lake ? x.lake.short : null, fangDatum(x.e.ts), x.e.rod, x.rekord ? 'Rekord' : null].filter(Boolean).join(' · '), gewicht: kg(x.e.weightKg) })),
      keine: !liste.length, keineText: see && d.faenge.length ? 'Am ' + see.short + ' ist noch kein Fang eingetragen.' : 'Noch kein Fang eingetragen.',
      krisiuText: d.kandidat ? `Den ${d.kandidat.species} vom ${new Date(d.kandidat.ts).getDate()}.${new Date(d.kandidat.ts).getMonth() + 1}. kennst du vielleicht schon.` : null
    };
  }
}
dcSeite(VF, Faenge, async () => {
  const alle = (await entries.list()).filter(e => e.type === 'fang').sort((a, b) => b.ts - a.ts);
  const seen = {}; for (const l of await lakes.list()) seen[l.id] = l;
  const faenge = alle.map(e => ({ e, lake: seen[e.lakeId], rekord: istRekord(e, alle) }));
  let kandidat = null;
  for (const x of faenge.slice(0, 5)) if (!x.e.fishId && (await photosOf(x.e.id)).length && (await kandidaten(x.e)).length) { kandidat = x.e; break; }
  return { faenge, kandidat, seen: Object.values(seen).sort(seeOrdnung) };
}, { auch: ['faenge'] });

class FangKarte extends macheK(DCLogic) {
  async componentDidMount() {
    const d = this.props.daten; if (!d) return go('Faenge');
    this.setState({ foto: await fotoVon(d.e.id, true) });
    if (!d.e.weather && navigator.onLine !== false) { await Promise.race([syncWeather(), new Promise(r => setTimeout(r, 6000))]); const e = await entries.get(d.e.id); if (e) { d.e = e; this.forceUpdate(); } }
  }
  extra(st) {
    const d = this.props.daten; if (!d) return {};
    const { e, lake, rekord } = d, w = e.weather;
    // Fang löschen: 2 Sekunden halten → Mülleimer → antippen (wie beim Ansitz). Das Foto geht mit weg.
    const h = halten(this, 'fang', async () => {
      if (!window.confirm('Diesen Fang löschen? ' + e.species + (isNum(e.weightKg) ? ' ' + kg(e.weightKg) : '') + ' vom ' + datumKurz(new Date(e.ts)) + ' ' + e.time.slice(11) + ' Uhr.')) return;
      const weg = await sicher(async () => { for (const p of await photosOf(e.id)) await removePhoto(p.id); return entries.remove(e.id); });
      if (weg) { toast('Fang gelöscht.'); location.hash = zurueckZu('FangKarte', '#/Faenge'); }
    });
    return {
      h, loeschText: h.muell ? 'Mülleimer antippen' : 'Löschen · 2 Sek. halten',
      // Gewicht nachtragen oder ändern (oft wird erst nach dem Eintragen gewogen)
      gewichtText: isNum(e.weightKg) ? 'Gewicht ändern' : 'Gewicht nachtragen',
      gewichtAendern: async ev => {
        if (ev) ev.preventDefault();
        const v = window.prompt('Gewicht in Kilo, z. B. 12,4 (leer = kein Gewicht):', isNum(e.weightKg) ? String(e.weightKg).replace('.', ',') : '');
        if (v === null) return;
        const neu = await sicher(() => entries.save({ id: e.id, weightKg: v.trim() === '' ? null : v }));
        if (!neu) return;
        d.e = neu; d.rekord = istRekord(neu, (await entries.list()).filter(x => x.type === 'fang'));
        this.forceUpdate(); toast(isNum(neu.weightKg) ? 'Gewicht gespeichert: ' + kg(neu.weightKg) : 'Gewicht entfernt.');
      },
      zurueckLink: zurueckZu('FangKarte', '#/Faenge'),
      pille: d.frisch ? 'Gespeichert ✓' : datumKurz(new Date(e.ts)),
      foto: st.foto || null, ohneFoto: !st.foto,
      art: e.species, gewicht: kg(e.weightKg),
      ort: [lake ? lake.name : null, datumKurz(new Date(e.ts)), e.time.slice(11)].filter(Boolean).join(' · '),
      wetter: wetterZeile(w) || 'Wetter wird nachgeholt, sobald Netz da ist.',
      rute: [e.rod, e.bait ? e.bait.replace(' + ', ' mit ') : null].filter(Boolean).join(' · ') || null,
      spruch: w && druckKlasse(w) === 'fallend' ? 'Druck fällt – und du fängst. Sauber! 🎉' : tagesKlasse(e) === 'Nacht' ? 'Nachtfisch! Sauber gemacht. 🎉' : w && regenKlasse(w) === 'Regen' ? 'Bei Regen gefangen – merk ich mir. 🎉' : 'Petri Heil! 🎉',
      rekord: rekord ? 'Neuer Rekord: schwerster ' + e.species + ' am ' + (lake ? lake.short : 'Gewässer') : null,
      teilen: async ev => {
        if (ev) ev.preventDefault();
        const text = `${e.species}${e.weightKg ? ' ' + zahl(e.weightKg) + ' kg' : ''} · ${lake ? lake.name : ''} · ${datumKurz(new Date(e.ts))} ${e.time.slice(11)} Uhr`;
        try {
          const p = (await photosOf(e.id))[0];
          const datei = p && p.blob ? new File([p.blob], 'fang.jpg', { type: 'image/jpeg' }) : null;
          if (datei && navigator.canShare && navigator.canShare({ files: [datei] })) await navigator.share({ files: [datei], text });
          else if (navigator.share) await navigator.share({ text });
          else { await navigator.clipboard.writeText(text); toast('Text kopiert – jetzt einfügen, wo du willst.'); }
        } catch (err) { if (!err || err.name !== 'AbortError') toast('Teilen hat nicht geklappt.', { fehler: true }); }
      }
    };
  }
}
dcSeite(VK, FangKarte, async id => {
  const e = id ? await entries.get(id) : (await entries.list()).filter(x => x.type === 'fang').sort((a, b) => b.ts - a.ts)[0];
  if (!e) return null;
  const alle = (await entries.list()).filter(x => x.type === 'fang');
  return { e, lake: await lakes.get(e.lakeId), rekord: istRekord(e, alle), frisch: Date.now() - (e.createdAt || 0) < 10 * 60000 };
}, { auch: ['fangkarte'] });
