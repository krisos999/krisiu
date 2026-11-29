// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Spot.js.
export default function (DCLogic) {
class Component extends DCLogic {
renderVals() {
const s = this.state || {};
const ansicht = (this.state || {}).ansicht || 'luft', tabAn = "flex: none; display: flex; align-items: center; justify-content: center; padding: 0 11px; border: 0; border-radius: 13px; font: 700 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: #00FF5E; color: #000000", tabAus = "flex: none; display: flex; align-items: center; justify-content: center; padding: 0 11px; border: 0; border-radius: 13px; font: 600 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: transparent; color: #ece8dc";   // Kartenansicht: luft | tiefe | kontur
const platzModus = s.modus === 'platz';
const P = { x: s.px === undefined ? 114.1 : s.px, y: s.py === undefined ? 221.7 : s.py };
const K = { x: s.kx === undefined ? 114.4 : s.kx, y: s.ky === undefined ? 187.2 : s.ky };
const dx = K.x - P.x, dy = K.y - P.y;
const len = Math.sqrt(dx * dx + dy * dy);
const ang = Math.atan2(dy, dx) * 180 / Math.PI;
const meter = Math.max(5, Math.round(len / 0.3130 / 5) * 5);
const an = "display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; box-sizing: border-box; border-radius: 12px; font: 600 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; cursor: pointer; border: 1px solid #00FF5E; background: #00FF5E; color: #000000";
const aus = "display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; box-sizing: border-box; border-radius: 12px; font: 600 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; cursor: pointer; border: 1px solid #444444; background: #141414; color: #ece8dc";
const pAn = "flex: 1; display: flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 13px; font: 700 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: #00FF5E; color: #000000";
const pAus = "flex: 1; display: flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 13px; font: 600 12.5px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.8px; cursor: pointer; background: transparent; color: #ece8dc";
const gruen = platzModus || !!s.platz;
const r = platzModus ? 8.5 : 7;
return {
spotModus: !platzModus,
platzModus: platzModus,
tabSpot: platzModus ? aus : an,
tabPlatz: platzModus ? an : aus,
zeigeSpot: () => this.setState({ modus: 'spot' }),
zeigePlatz: () => this.setState({ modus: 'platz' }),
speicherePlatz: () => this.setState({ modus: 'spot', platz: true }), meinStandort: (e) => { e.stopPropagation(); this.setState({ px: undefined, py: undefined, modus: 'spot', platz: true }); },
luftbild: ansicht !== 'kontur',
hatTiefe: true, zeigTiefe: ansicht === 'tiefe', tiefeVon: '0,75 m', tiefeBis: '3,5 m',
legendeStil: "position: absolute; left: 10px; bottom: 22px; display: flex; align-items: center; gap: 6px; height: 22px; box-sizing: border-box; padding: 0 8px; border-radius: 11px; background: rgba(0, 0, 0, 0.78); border: 1px solid #444444; font: 600 11.5px/1 Barlow, sans-serif; color: #ece8dc; white-space: nowrap; pointer-events: none",
tabLuft: ansicht === 'luft' ? tabAn : tabAus, tabTiefe: ansicht === 'tiefe' ? tabAn : tabAus, hatHot: true, zeigHot: ansicht === 'hot', tabHot: ansicht === 'hot' ? tabAn : tabAus, zeigeHot: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'hot' }); }, hotGrund: true, hotHinweis: 'nur wo dein Boot gefahren ist', hotLegendeStil: "position: absolute; left: 10px; bottom: 22px; display: flex; flex-direction: column; gap: 5px; box-sizing: border-box; padding: 6px 9px; border-radius: 10px; background: rgba(0, 0, 0, 0.78); border: 1px solid #444444; font: 600 11.5px/1.1 Barlow, sans-serif; color: #ece8dc; white-space: nowrap; pointer-events: none", hotArten: [{ t: 'Kante', s: "display: inline-block; flex: none; width: 10px; height: 10px; background: #00FF5E; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%)" }, { t: 'Kuppe', s: "display: inline-block; flex: none; width: 11px; height: 10px; background: #FFE14D; clip-path: polygon(50% 0, 100% 100%, 0 100%)" }, { t: 'Rinne', s: "display: inline-block; flex: none; width: 11px; height: 10px; background: #5CE1E6; clip-path: polygon(0 0, 100% 0, 50% 100%)" }],
zeigeLuft: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'luft' }); },
zeigeTiefe: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'tiefe' }); },
tabKontur: ansicht === 'kontur' ? tabAn : tabAus,
zeigeKontur: (e) => { if (e && e.stopPropagation) e.stopPropagation(); this.setState({ ansicht: 'kontur' }); },
tippen: (e) => {
const b = e.currentTarget.getBoundingClientRect();
const f = b.width / 342;
const x = Math.max(4, Math.min(336, (e.clientX - b.left) / f - 1));
const y = Math.max(4, Math.min(394, (e.clientY - b.top) / f - 1));
if (platzModus) this.setState({ px: x, py: y }); else this.setState({ kx: x, ky: y });
},
linie: 'position: absolute; left: ' + P.x + 'px; top: ' + (P.y - 1) + 'px; width: ' + len + 'px; height: 0; border-top: 2px dashed #00FF5E; transform-origin: 0 1px; transform: rotate(' + ang + 'deg); pointer-events: none; opacity: ' + (platzModus ? 0.35 : 1),
pin: 'position: absolute; left: ' + K.x + 'px; top: ' + K.y + 'px; width: 0; height: 0; pointer-events: none; z-index: 2; opacity: ' + (platzModus ? 0.35 : 1), pinPunkt: 'position: absolute; left: -5px; top: -5px; width: 10px; height: 10px; box-sizing: border-box; border-radius: 50%; border: 2px solid #000000; background: #00FF5E; box-shadow: 0 0 0 3px rgba(0, 255, 94, 0.35)', pinZahl: "position: absolute; left: 5px; bottom: 3px; font: 700 15px/1 'Barlow Condensed', sans-serif; color: #00FF5E; text-shadow: 0 0 3px #000000, 0 0 3px #000000, 0 0 2px #000000; white-space: nowrap", pinNr: 1,
platzAnker: 'position: absolute; left: ' + P.x + 'px; top: ' + P.y + 'px; width: 0; height: 0; pointer-events: none; z-index: 1', ring: platzModus ? 'position: absolute; left: -19px; top: -19px; width: 38px; height: 38px; box-sizing: border-box; border-radius: 50%; background: rgba(0, 255, 94, 0.2); border: 1.5px solid rgba(0, 255, 94, 0.7)' : 'display: none',
punkt: 'position: absolute; left: ' + (-r) + 'px; top: ' + (-r) + 'px; width: ' + (2 * r) + 'px; height: ' + (2 * r) + 'px; box-sizing: border-box; border-radius: 50%; background: ' + (gruen ? '#00FF5E' : '#ece8dc') + '; border: 2px solid #000000',
schild: 'position: absolute; top: -8px; right: 13px; font: 600 12px/16px Barlow, sans-serif; white-space: nowrap; color: ' + (gruen ? '#00FF5E' : '#ece8dc') + '; text-shadow: 0 0 3px #000000, 0 0 3px #000000, 0 0 2px #000000',
schildText: gruen ? 'Angelplatz' : 'Du',
entfernung: meter + ' m'
};
}
}
return Component;
}
