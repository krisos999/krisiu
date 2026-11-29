// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/RutenTipp.js.
export default function (DCLogic) {
class Component extends DCLogic {
// Beispiel im Entwurf (ACW, milder Tag mit Südwest). Die App rechnet den Tipp aus den echten Daten: deine Spots und Kanten,
// deine Regeln, deine Bisse, Wind und Wetter. Kennt Krisiu an einem See keine Spots, nennt er keine Stelle.
tipp() { return { ruten: [], n: 2 }; }   // Beispiel nur im Entwurf
renderVals() {
const ansicht = (this.state || {}).ansicht || 'luft', tabAn = "flex: none; display: flex; align-items: center; justify-content: center; padding: 0 11px; border: 0; border-radius: 13px; font: 700 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: #00FF5E; color: #000000", tabAus = "flex: none; display: flex; align-items: center; justify-content: center; padding: 0 11px; border: 0; border-radius: 13px; font: 600 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: transparent; color: #ece8dc";   // Kartenansicht: luft | tiefe | kontur
const st = this.state || {}, T = this.tipp(), n = Math.min(st.n || T.n || 2, Math.max(1, T.ruten.length));
const ruten = T.ruten.slice(0, n);
const chipAn = "width: 44px; height: 40px; padding: 0; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 17px/1 'Barlow Condensed', sans-serif; cursor: pointer";
const chipAus = chipAn.replace('border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000', 'border: 1px solid #444444; background-color: #141414; color: #ece8dc');
const pin = (an) => 'position: absolute; width: 0; height: 0; pointer-events: none; z-index: ' + (an ? 2 : 1), punkt = (an) => 'position: absolute; left: -5px; top: -5px; width: 10px; height: 10px; box-sizing: border-box; border-radius: 50%; border: 2px solid #000000; background: ' + (an ? '#00FF5E; box-shadow: 0 0 0 3px rgba(0, 255, 94, 0.35)' : '#ece8dc'), zahl = (an) => "position: absolute; left: 5px; bottom: 3px; font: 700 15px/1 'Barlow Condensed', sans-serif; color: " + (an ? '#00FF5E' : '#ece8dc') + '; text-shadow: 0 0 3px #000000, 0 0 3px #000000, 0 0 2px #000000; white-space: nowrap';
return Object.assign({
kurz: T.kurz, wann: T.wann, pille: T.pille, zurueckLink: T.zurueckLink, satz: T.satz, lageText: T.lageText,
zahlen: [1, 2, 3, 4].filter((z) => z <= Math.max(2, T.ruten.length)).map((z) => ({ text: String(z), p: z === n, s: z === n ? chipAn : chipAus, k: () => this.setState({ n: z }) })),
mitWind: !!T.mitWind, windText: 'Wind ' + (T.wind || ''), pfeilStil: 'flex: none; transform: rotate(' + (((T.windGrad || 0) + 180) % 360) + 'deg)',
platzStil: T.platz ? 'position: absolute; left: ' + T.platz.x + 'px; top: ' + T.platz.y + 'px; width: 14px; height: 14px; margin: -7px 0 0 -7px; box-sizing: border-box; border-radius: 50%; background: #ece8dc; border: 2px solid #000000; pointer-events: none' : 'display: none',
pins: ruten.map((r) => ({ nr: r.nr, s: pin(true) + '; left: ' + r.x + 'px; top: ' + r.y + 'px', punkt: punkt(true), zahl: zahl(true) })),
hatStellen: !T.ohneStellen && ruten.length > 0, ohneStellen: !!T.ohneStellen || !ruten.length, leerText: T.leerText, leerLink: T.leerLink,
karten: ruten.map((r, i) => ({ nr: r.nr, name: r.name, rechts: r.rechts, gruende: r.gruende, hatWarn: !!r.warn, warn: r.warn, hatLink: !!T.linkText, linkText: 'Rute ' + r.nr + ' ' + T.linkText, link: '#', klick: (e) => this.einrichten(e, r, i) })),
hatRegel: !!T.regelText, regelKopf: T.regelKopf, regelText: T.regelText, beruht: T.beruht,
knopf: T.knopf, weiterLink: T.weiterLink, selbstText: T.selbstText, selbstLink: T.selbstLink,
uebernehmen: (e) => this.uebernehmen(e, ruten),
toastAn: !!st.toast, toastText: st.toast || ''
}, {
hatTiefe: true, zeigTiefe: ansicht === 'tiefe', tiefeVon: '0,75 m', tiefeBis: '3,5 m',
legendeStil: "position: absolute; left: 10px; bottom: 22px; display: flex; align-items: center; gap: 6px; height: 22px; box-sizing: border-box; padding: 0 8px; border-radius: 11px; background: rgba(0, 0, 0, 0.78); border: 1px solid #444444; font: 600 11.5px/1 Barlow, sans-serif; color: #ece8dc; white-space: nowrap; pointer-events: none",
tabLuft: ansicht === 'luft' ? tabAn : tabAus, tabTiefe: ansicht === 'tiefe' ? tabAn : tabAus, hatHot: true, zeigHot: ansicht === 'hot', tabHot: ansicht === 'hot' ? tabAn : tabAus, zeigeHot: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'hot' }); }, hotGrund: true, hotHinweis: 'nur wo dein Boot gefahren ist', hotLegendeStil: "position: absolute; left: 10px; bottom: 22px; display: flex; flex-direction: column; gap: 5px; box-sizing: border-box; padding: 6px 9px; border-radius: 10px; background: rgba(0, 0, 0, 0.78); border: 1px solid #444444; font: 600 11.5px/1.1 Barlow, sans-serif; color: #ece8dc; white-space: nowrap; pointer-events: none", hotArten: [{ t: 'Kante', s: "display: inline-block; flex: none; width: 10px; height: 10px; background: #00FF5E; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" }, { t: 'Kuppe', s: "display: inline-block; flex: none; width: 11px; height: 10px; background: #FFE14D; clip-path: polygon(50% 0, 100% 100%, 0 100%)" }, { t: 'Rinne', s: "display: inline-block; flex: none; width: 11px; height: 10px; background: #5CE1E6; clip-path: polygon(0 0, 100% 0, 50% 100%)" }],
zeigeLuft: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'luft' }); },
zeigeTiefe: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'tiefe' }); }
}, this.extra(st, T, ruten));
}
// Im Entwurf nur der Weg; die App trägt Krisius Stellen wirklich ein.
uebernehmen(e, ruten) {}
einrichten(e, r, i) { if (e && e.preventDefault) e.preventDefault(); this.zeige('In der App öffnet sich Rute ' + r.nr + ' mit dieser Stelle.'); }
zeige(t) {
this.setState({ toast: t });
clearTimeout(this._t);
this._t = setTimeout(() => this.setState({ toast: '' }), 2600);
}
componentWillUnmount() { clearTimeout(this._t); }
extra(st) { return {}; }
}
return Component;
}
