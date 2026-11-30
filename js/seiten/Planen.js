// 10 · Ansitz planen, 10a · Deine Chancen, 10b · Ein Tag – 1:1 wie Entwurf.
// Sterne nach den Faustregeln des Anglers aus der Vorhersage; ab dem 7. Tag nur Tendenz.
import VP from '../vorlagen/Planen.js';
import macheP from '../vorlagen/Planen.logik.js';
import VE from '../vorlagen/PlanErgebnis.js';
import VT from '../vorlagen/PlanTag.js';
import macheT from '../vorlagen/PlanTag.logik.js';
import { tagSymbole } from '../ui/symbole.js';
import { seeFoto } from '../ui/seefoto.js';   // Wetter-Hintergrund (wetterArt, bild) aus dem Entwurf
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';
import { isNum } from '../core/util.js';
import { settings } from '../core/repo.js';
import { go, toast, zahl, zurueckZu } from '../ui/app.js';
import { alleSeen } from '../ui/daten.js';
import { beissfenster, STERNE_WORT } from '../ui/analyse.js';
import { bewerte, platzTippWahl } from '../ui/planen.js';
import { planFuer, planGenau, planText } from '../core/plaene.js';

const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const ausIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const heute0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const plusTag = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const wt = d => TAGE[d.getDay()].slice(0, 2);
const dm = d => d.getDate() + '.' + (d.getMonth() + 1) + '.';
const lang = d => TAGE[d.getDay()] + ', ' + dm(d);
const minus = v => String(v).replace('-', '−');
const gross = s => s.charAt(0).toUpperCase() + s.slice(1);
const WORT = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
const sterneListe = n => [0, 1, 2, 3, 4].map(i => (i < n ? '#ff1e1e' : '#2e2e2e'));
const quelleText = q => (!q ? 'der Wettervorhersage' : /dwd/i.test(q) ? 'des DWD' : 'von ' + q);
const druckPhrase = (t, b) => {
  const dp = b.druckAenderung, auf = isNum(t.druckBis) ? ' auf ' + Math.round(t.druckBis) : '';
  if (dp == null) return null;
  if (dp <= -4) return 'Druck fällt deutlich' + auf; if (dp <= -1.5) return 'Druck fällt' + (dp > -2.5 ? ' leicht' : '');
  if (dp >= 4) return 'Druck steigt stark' + auf; if (dp >= 1.5) return 'Druck steigt';
  return isNum(t.druckMittel) && t.druckMittel >= 1022 ? 'Hoch bei ' + Math.round(t.druckMittel) : 'Druck stabil';
};
const POSITIV = /milde Nacht|Druck fällt|bedeckt|Wind aus (S|SW|W)$|wärmer|leichter Regen|Umschwung/;

/* ---------- Ansitz planen ---------- */
// Letzte Wahl (See, Ein Tag/Zeitraum, Tage) für diese Sitzung merken: Wer nach „Chancen prüfen“ zurückkommt,
// findet seine Tage wieder. Tage als Datum, damit es auch nach Mitternacht noch stimmt; Vergangenes fällt weg.
// Ohne gemerkte Wahl ist kein Tag angeklickt – der Angler wählt selbst.
const WAHL = 'plan-wahl';
class Planen extends macheP(DCLogic) {
  async componentDidMount() {
    const w = await settings.get('wecker', null), sel = this.gemerkt();
    this.setState(Object.assign({ wecker: !!(w && w.an) }, sel ? { sel } : {}));
  }
  gemerkt() {
    let m = null; try { m = JSON.parse(sessionStorage.getItem(WAHL) || 'null'); } catch (e) { /* nichts gemerkt */ }
    if (!m) return null;
    const d = this.props.daten, sel = {}, h = heute0().getTime();
    const g0 = m.see === 'alle' ? d.seen.length : d.seen.findIndex(l => l.id === m.see);
    if (g0 >= 0 && (g0 < d.seen.length || d.seen.length > 1)) sel.g0 = [g0];
    if (m.modus === 0 || m.modus === 1) sel.g2 = [m.modus];
    sel.g3 = (m.tage || []).map(s => Math.round((ausIso(s).getTime() - h) / 864e5)).filter(i => i >= 0 && i < 10);
    if (sel.g2 && sel.g2[0] === 0 && sel.g3.length > 1) sel.g3 = [Math.min.apply(null, sel.g3)];
    return sel;
  }
  merken() {
    const d = this.props.daten, see = this.aktuell('g0')[0], tage = this.aktuell('g3').slice().sort((x, y) => x - y);
    const wahl = { see: see >= d.seen.length ? 'alle' : (d.seen[see] || {}).id, modus: this.aktuell('g2')[0], tage: tage.map(i => iso(plusTag(heute0(), i))) };
    try { sessionStorage.setItem(WAHL, JSON.stringify(wahl)); } catch (e) { /* egal */ }
  }
  wahl(g, i) { super.wahl(g, i); setTimeout(() => this.merken(), 0); }
  /** Foto oben: gewählter See (VSA/ACW); „Beide“ = Gewässer im Blick. */
  renderVals() {
    const v = super.renderVals(), d = this.props.daten, g = (this.aktuell('g0') || [])[0];
    seeFoto(d && d.seen && g != null && g < d.seen.length ? d.seen[g].short : null);
    return v;
  }
  aktuellSpezial(g, st) {
    const d = this.props.daten; if (g !== 'g0' || (st.sel && st.sel.g0)) return null;
    return [d.seen.length > 1 ? d.seen.length : 0];
  }
  extra(st) {
    const d = this.props.daten, G = this.gruppen();
    const tage = Array.from({ length: 10 }, (_, i) => plusTag(heute0(), i));
    const see = this.aktuell('g0')[0];
    const chipsSee = d.seen.map(l => ({ text: l.short })).concat(d.seen.length > 1 ? [{ text: d.seen.length === 2 ? 'Beide' : 'Alle' }] : [])
      .map((c, i) => ({ text: c.text, p: i === see, s: i === see ? G.g0.an[0] : G.g0.aus[0], k: () => this.wahl('g0', i) }));
    const gew = this.aktuell('g3').slice().sort((x, y) => x - y);
    let zt = 'Noch kein Tag gewählt';
    if (gew.length === 1) zt = wt(tage[gew[0]]) + ' ' + tage[gew[0]].getDate() + '. · Tag und Nacht';
    else if (gew.length > 1) {
      const amStueck = gew[gew.length - 1] - gew[0] === gew.length - 1;
      const k = i => wt(tage[i]) + ' ' + tage[i].getDate() + '.';
      zt = (amStueck ? k(gew[0]) + ' – ' + k(gew[gew.length - 1]) : gew.length + ' Tage gewählt') + ' · ' + gew.length + ' Tage und Nächte';
    }
    if (gew.some(i => i >= 6)) zt += ' · ab dem 7. Tag nur Tendenz';
    if (!d.seen.length) zt = 'Zum Planen braucht ein Gewässer seine Lage – leg unter „Mehr“ eins mit Koordinaten an.';
    const cur = this.aktuell('g3');
    return {
      seen: chipsSee, zeitraumText: zt,
      tage: tage.map((t, i) => { const an = cur.indexOf(i) >= 0; return { wt: wt(t), tag: t.getDate() + '.', p: an, s: an ? G.g3.an[0] : G.g3.aus[0], k: () => this.wahl('g3', i) }; }),
      weckerText: st.wecker ? 'an' : 'aus',
      pruefen: ev => {
        if (ev) ev.preventDefault();
        if (!d.seen.length) return toast('Erst ein Gewässer mit Lage – über „Mehr“ die Startdatei einlesen.', { fehler: true });
        if (!gew.length) return this.zeige('Wähl mindestens einen Tag.');
        const s = see >= d.seen.length ? 'alle' : d.seen[see].id;
        const param = [s, 'tn', gew.map(i => iso(tage[i])).join(',')].join('~');
        sessionStorage.setItem('plan-ergebnis', param); this.merken();
        go('PlanErgebnis', param);
      }
    };
  }
}
dcSeite(VP, Planen, async () => ({ seen: (await alleSeen()).filter(l => isNum(l.lat)) }), { auch: ['planen'] });

/* ---------- Deine Chancen ---------- */
class PlanErgebnis extends DCLogic {
  async componentDidMount() {
    const d = this.props.daten; if (!d) return go('Planen');
    const erg = [];
    for (const lake of d.seen) erg.push(Object.assign({ lake }, await bewerte(lake, d.tage).catch(() => ({ tage: [] }))));
    this.setState({ erg });
  }
  renderVals() {
    const d = this.props.daten; if (!d) return {};
    const st = this.state || {}, tage = d.tage;
    const titel = tage.length === 1 ? wt(tage[0]) + ' ' + dm(tage[0]) : tage[0].getDate() + '.–' + dm(tage[tage.length - 1]);
    const unter = d.seen.map(l => l.short).join(' und ') + ' · Tag und Nacht · ' + (tage.length <= 10 ? WORT[tage.length] : tage.length) + (tage.length === 1 ? ' Tag' : ' Tage') + ' geprüft';
    const pl = lake => { const p = (d.plaene || {})[lake.id], zr = tage[0].getDate() + '.–' + dm(tage[tage.length - 1]);
      return { planLink: '#/PlanRuten/' + lake.id + '~' + iso(tage[0]) + '~' + iso(tage[tage.length - 1]), planRand: p ? '#00FF5E' : '#2e2e2e',
        planTitel: p ? 'Dein Plan · ' + p.rods.length + (p.rods.length === 1 ? ' Rute' : ' Ruten') : tage.length === 1 ? 'Ruten für diesen Tag planen' : 'Ruten für den Zeitraum planen',
        planInfo: p ? lake.short + ' · ' + planText(p) : (tage.length === 1 ? dm(tage[0]) : zr) + ' · ' + lake.short + ' · Spots und Köder vorab festlegen' }; };
    const basis = Object.assign({ titel, unter, zeilen: [], mitBest: false, bestSterne: [], bestSterneAria: '', bestWort: '', mitLegende: false }, pl(d.seen[0]));
    if (!st.erg) return Object.assign(basis, { bestTitel: 'Einen Moment …', lage: 'Die Vorhersage wird geholt.', beruht: '' });
    const alle = st.erg.flatMap(r => r.tage.filter(x => x.b).map(x => Object.assign({ lake: r.lake }, x)));
    if (!alle.length) return Object.assign(basis, { bestTitel: 'Keine Vorhersage', lage: navigator.onLine === false ? 'Ohne Netz gibt es keine Vorhersage. Versuch es gleich noch mal.' : 'Für diese Tage liegt noch keine Vorhersage vor – meist reicht sie etwa zehn Tage voraus.', beruht: '' });
    const best = alle.slice().sort((a, b) => b.b.roh - a.b.roh || a.tag - b.tag)[0];
    const kaltStabil = alle.filter(x => x.b.kaltStabil).length >= alle.length * 0.6;
    const mildNass = alle.filter(x => x.b.mildNass).length >= alle.length * 0.5;
    const frost = alle.filter(x => isNum(x.t.nachtMin) && x.t.nachtMin < 0).length;
    const hoch = alle.filter(x => isNum(x.t.druckMittel) && x.t.druckMittel >= 1022).length >= alle.length * 0.5;
    const umschwung = alle.find(x => x.b.umschwung);
    const satz = [];
    if (kaltStabil) satz.push('Es bleibt ' + (tage.length > 1 ? 'die ganze Zeit ' : '') + 'kalt' + (frost || hoch ? ', mit ' + [frost ? (frost === 1 ? 'einer Frostnacht' : 'Frostnächten') : null, hoch ? 'hohem Druck' : null].filter(Boolean).join(' und ') : '') + '.');
    else if (mildNass) satz.push('Mild und feucht – gute Bedingungen.');
    const plus = best.b.gruende.filter(g => POSITIV.test(g));
    if (best.b.umschwung) satz.push('Am ' + TAGE[best.tag.getDay()] + ' kommt der Umschwung von kalt-klar zu mild-trüb – das ist eine Top-Beißphase.');
    else if (plus.length) satz.push('Am ' + TAGE[best.tag.getDay()] + ' spricht am meisten dafür: ' + plus.slice(0, 3).join(', ') + '.');
    else satz.push('Am ' + TAGE[best.tag.getDay()] + ' ist es noch am wenigsten schlecht.');
    if (umschwung && umschwung !== best) satz.push('Achtung: Umschwung kalt-klar → mild-trüb am ' + lang(umschwung.tag) + '.');
    if (d.seen.length > 1 && kaltStabil) satz.push('Bei so einer Phase läuft der tiefe Baggersee besser als der flache Weiher.');
    else if (d.seen.length > 1 && mildNass) satz.push('Ein flacher Weiher reagiert darauf schneller und stärker als ein tiefer Baggersee.');
    const quellen = [...new Set(st.erg.map(r => r.quelle).filter(Boolean))];
    const tendenz = alle.some(x => x.tendenz);
    const zeilen = tage.map(tag => {
      const jeSee = st.erg.map(r => Object.assign({ lake: r.lake }, r.tage.find(x => x.tag.getTime() === tag.getTime())));
      const gut = jeSee.filter(x => x.b).sort((a, b) => b.b.roh - a.b.roh)[0];
      if (!gut) return { link: '#/PlanErgebnis/' + d.param, see: d.seen[0].short, titel: wt(tag) + ' · ' + dm(tag), wort: '–', sterne: sterneListe(0), aria: 'keine Vorhersage', info: 'noch keine Vorhersage', symbole: tagSymbole(null, tag.getTime()) };
      const t = gut.t;
      return {
        link: '#/PlanTag/' + gut.lake.id + '~' + iso(tag), see: gut.lake.short, titel: wt(tag) + ' · ' + dm(tag),
        wort: STERNE_WORT[gut.b.sterne] + (gut.tendenz ? ' · Tendenz' : ''), sterne: sterneListe(gut.b.sterne), aria: gut.b.sterne + ' von 5 Sternen',
        symbole: tagSymbole(t, tag.getTime()),   // Wetter, Mond der Nacht, starker Wind
        info: [isNum(t.nachtMin) ? 'Nacht ' + minus(zahl(t.nachtMin, 0)) + ' °C' : null, isNum(t.tagMax) && t.tagMax < 0 ? 'Dauerfrost' : isNum(t.wolken) ? (t.wolken >= 70 ? 'bedeckt' : t.wolken <= 25 ? 'klar' : null) : null,
          druckPhrase(t, gut.b), t.wind ? 'Wind ' + t.wind + (isNum(t.windKmh) && t.windKmh < 10 ? ', schwach' : '') : null].filter(Boolean).join(' · ')
      };
    });
    return Object.assign(basis, pl(best.lake), {
      bestTitel: lang(best.tag) + ' · ' + best.lake.short, mitBest: true,
      bestSterne: sterneListe(best.b.sterne), bestSterneAria: best.b.sterne + ' von 5 Sternen', bestWort: best.b.sterne + ' von 5 · ' + STERNE_WORT[best.b.sterne] + (best.tendenz ? ' · nur Tendenz' : ''),
      lage: satz.join(' '),
      beruht: 'Beruht auf: Vorhersage ' + quelleText(quellen[0]) + ' vom ' + dm(new Date()) + ' und deinen Faustregeln' + (tendenz ? ' · ab dem 7. Tag nur Tendenz' : ''),
      zeilen
    });
  }
}
dcSeite(VE, PlanErgebnis, async param => {
  const [see, , tageTxt] = String(param || sessionStorage.getItem('plan-ergebnis') || '').split('~');
  const seen = (await alleSeen()).filter(l => isNum(l.lat) && (see === 'alle' || l.id === see));
  const tage = (tageTxt || '').split(',').filter(Boolean).map(ausIso);
  if (!seen.length || !tage.length) return null;
  const plaene = {};
  for (const l of seen) { const p = await planGenau(l.id, iso(tage[0]), iso(tage[tage.length - 1])); if (p) plaene[l.id] = p; }
  return { seen, tage, plaene, param: param || sessionStorage.getItem('plan-ergebnis') };
}, { auch: ['planergebnis'] });

/* ---------- Ein Tag ---------- */
class PlanTag extends macheT(DCLogic) {
  async componentDidMount() {
    const d = this.props.daten; if (!d) return go('Planen');
    const r = await bewerte(d.lake, [d.tag]).catch(() => null);
    this.setState({ r, x: r && r.tage[0] });
  }
  renderVals() {
    const d = this.props.daten; if (!d) return {};
    const st = this.state || {}, x = st.x, tag = d.tag;
    const leer = { pille: wt(tag) + ' ' + dm(tag) + ' · ' + d.lake.short, titel: lang(tag), kurz: d.lake.short, seeName: d.lake.name,
      planLink: '#/PlanRuten/' + d.lake.id + '~' + (d.plan ? d.plan.von + '~' + d.plan.bis : iso(tag) + '~' + iso(tag)), planRand: d.plan ? '#00FF5E' : '#2e2e2e',
      planTitel: d.plan ? 'Dein Plan · ' + d.plan.rods.length + (d.plan.rods.length === 1 ? ' Rute' : ' Ruten') : 'Ruten für diesen Tag planen',
      planInfo: d.plan ? planText(d.plan) : 'Noch kein Plan – Spots und Köder vorab festlegen', sterne: sterneListe(0), sterneAria: '', wort: st.r ? 'Keine Vorhersage' : '…',
      nacht: '–', nachtText: '', tag: '–', druck: '–', druckText: '', wind: '–', windText: '', wolken: '–', wolkenText: '', regen: '–', regenText: '',
      fenster: st.r ? 'Keine Vorhersage' : 'Einen Moment …', fensterText: st.r ? 'Für diesen Tag liegt noch keine Vorhersage vor.' : 'Die Vorhersage wird geholt.', beruht: '',
      zurueckLink: zurueckZu('PlanTag', sessionStorage.getItem('plan-ergebnis') ? '#/PlanErgebnis/' + sessionStorage.getItem('plan-ergebnis') : '#/Planen'),
      // Bewegter Hintergrund nach dem Wetter des Tages (Sonne, Wolken, Regen, Schneeregen, Schnee); ohne Vorhersage bleibt er schwarz
      wetterBild: el => this.bild(el, x && x.t ? this.wetterArt(x.t) : null), wetterAria: x && x.t ? 'Wetter-Hintergrund: ' + this.wetterName(this.wetterArt(x.t)) : 'Wetter-Hintergrund',
      mitVorschau: false, vorschauText: '', vorschau: () => {}, mitWarum: false, warum: [], tipp: null };
    if (!x || !x.b) return leer;
    const { t, b } = x, f = beissfenster(t, b), dp = b.druckAenderung;
    // „Warum x Sterne?“: dieselbe Rechnung wie tagesSterne, Zeile für Zeile. Weicht sie je ab, wird sie nicht gezeigt (nur echte Begründung).
    const warum = this.warumWerte(t, x.v || null, d.lake.art);
    const rechnung = this.sterneRechnung(t, x.v || null, d.lake.art);
    const wahl = platzTippWahl(d.lake, t, b);
    const tipp = wahl ? Object.assign({ see: d.lake.short, quelle: '' }, this.tippPunkte(wahl.text, { kalt: 'Kalt und stabil', mild: 'Mild', normal: 'Normal' }[wahl.art]))
      : { see: d.lake.short, titel: 'Noch keine Platz-Regeln', punkte: ['Die kommen mit deiner Startdatei oder sobald genug Fänge da sind.'], quelle: '' };
    if (wahl && wahl.wind) tipp.punkte = tipp.punkte.concat([wahl.wind]);
    return Object.assign(leer, rechnung && rechnung.sterne === b.sterne ? warum : { mitWarum: false }, { tipp }, {
      sterne: sterneListe(b.sterne), sterneAria: b.sterne + ' von 5 Sternen', wort: gross(STERNE_WORT[b.sterne]) + (x.tendenz ? ' · Tendenz' : ''),
      nacht: isNum(t.nachtMin) ? minus(zahl(t.nachtMin, 0)) + ' °C' : '–', nachtText: isNum(t.nachtMin) ? (t.nachtMin < -2 ? 'Frost' : t.nachtMin < 0 ? 'leichter Frost' : t.nachtMin < 5 ? 'kalt' : 'mild') : '',
      tag: isNum(t.tagMax) ? minus(zahl(t.tagMax, 0)) + ' °C' : '–',
      druck: dp == null ? '–' : dp <= -1.5 ? 'fällt' : dp >= 1.5 ? 'steigt' : 'stabil', druckText: isNum(t.druckVon) ? Math.round(t.druckVon) + ' → ' + Math.round(t.druckBis) + ' hPa' : '',
      wind: t.wind || '–', windText: !isNum(t.windKmh) ? '' : t.windKmh < 10 ? 'schwach' : t.windKmh < 25 ? 'mäßig' : 'kräftig',
      wolken: isNum(t.wolken) ? Math.round(t.wolken) + ' %' : '–', wolkenText: !isNum(t.wolken) ? '' : t.wolken >= 80 ? 'bedeckt' : t.wolken >= 40 ? 'wolkig' : 'klar',
      regen: zahl(t.regen) + ' mm', regenText: t.regen < 0.2 ? 'trocken' : t.regen <= 8 ? 'leicht' : 'viel',
      fenster: f ? gross(f.zeit.split(' – ')[0]) : '–', fensterText: [f && f.zeit.includes(' – ') ? gross(f.zeit.split(' – ')[1]) + '.' : null, f ? f.text : null].filter(Boolean).join(' '),
      beruht: 'Beruht auf: Vorhersage ' + quelleText(st.r.quelle) + ' vom ' + dm(new Date()) + ' und deinen Faustregeln' + (x.tendenz ? ' · nur Tendenz' : '')
    });
  }
}
dcSeite(VT, PlanTag, async param => {
  const [lakeId, tagTxt] = String(param || '').split('~');
  const lake = (await alleSeen()).find(l => l.id === lakeId);
  if (!lake || !tagTxt) return null;
  return { lake, tag: ausIso(tagTxt), plan: await planFuer(lake.id, tagTxt) };
}, { auch: ['plantag'] });
