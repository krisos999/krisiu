// 5a · Boilie-Jagd (läuft ohne Netz, Bestenliste bleibt auf dem Handy) und 5c · Kein Netz – 1:1 wie Entwurf.
import VS from '../vorlagen/Spiel.js';
import macheS from '../vorlagen/Spiel.logik.js';
import VK from '../vorlagen/KeinNetz.js';
import { dcSeite } from './basis.js';
import { DCLogic } from '../dc/laufzeit.js';

/**
 * Boilie-Jagd wird quer gespielt (Bühne 844 × 390 wie im Entwurf). Die App bleibt im Hochformat –
 * deshalb dreht sie die Bühne um 90° und passt sie in den Bildschirm ein; hält man das Handy quer, steht alles richtig.
 * Zeigt der Browser die Seite schon quer, wird nur eingepasst.
 */
class Spiel extends macheS(DCLogic) {
  componentDidMount() {
    if (super.componentDidMount) super.componentDidMount();
    this._dreh = () => this.drehen();
    window.addEventListener('resize', this._dreh); window.addEventListener('orientationchange', this._dreh);
    this.drehen();
  }
  componentWillUnmount() {
    if (super.componentWillUnmount) super.componentWillUnmount();
    window.removeEventListener('resize', this._dreh); window.removeEventListener('orientationchange', this._dreh);
  }
  drehen() {
    const box = this.__root; if (!box) return;
    const w = window.innerWidth, h = window.innerHeight, hoch = h > w;
    const s = hoch ? Math.min(h / 844, w / 390) : Math.min(w / 844, h / 390);
    box.style.cssText = 'position: fixed; left: 0; top: 0; width: 844px; height: 390px; overflow: hidden; background: #000; transform-origin: 0 0; z-index: 30; transform: ' +
      (hoch ? `translate(${(w + 390 * s) / 2}px, ${(h - 844 * s) / 2}px) rotate(90deg) scale(${s})` : `translate(${(w - 844 * s) / 2}px, ${(h - 390 * s) / 2}px) scale(${s})`);
  }
}
dcSeite(VS, Spiel, null, { auch: ['spiel'] });
class KeinNetz extends DCLogic { renderVals() { return {}; } }
dcSeite(VK, KeinNetz, null, { auch: ['keinnetz'] });
