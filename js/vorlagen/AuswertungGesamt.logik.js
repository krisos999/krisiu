// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/AuswertungGesamt.js.
export default function (DCLogic) {
// Auswertung über alle Ansitze (Wunsch 24.12.): Gesamtbild oben, unten ein einzelner Ansitz.
const AN = "height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid #00FF5E; background-color: #00FF5E; color: #000000; font: 700 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; cursor: pointer", AUS = "height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid #444444; color: #ece8dc; font: 600 18px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.04em; background: #141414; cursor: pointer";
class Component extends DCLogic {
  // Beispielwerte nur im Entwurf – die App rechnet werte() aus deinen Einträgen.
  werte(st) { return { hat: false, leer: true, leerText: '', zahlen: [], faktoren: [], stundenN: [], listen: [], ansitze: [] }; }   // Beispiel nur im Entwurf
  seenNamen() { return ['Alle', 'ACW', 'ERLE', 'VSA']; }
  renderVals() {
    const st = this.state || {};
    const w = this.werte(st), see = st.see || 0, zeit = st.zeit || 0;
    const chips = (namen, an, feld) => namen.map((t, i) => ({ text: t, p: i === an, s: i === an ? AN : AUS, k: () => this.setState({ [feld]: i }) }));
    const max = Math.max(1, ...(w.stundenN || [0]));
    const stunden = (w.stundenN || []).map((n) => ({ stil: 'flex: 1; border-radius: 2px 2px 0 0; background: ' + (n ? '#00FF5E' : '#2e2e2e') + '; height: ' + (n ? Math.max(6, Math.round(n / max * 96)) : 2) + 'px' }));
    const listen = (w.listen || []).map((l) => {
      const m = Math.max(1, ...l.zeilen.map((r) => r.n));
      return { titel: l.titel, leer: l.leer, zeilen: l.zeilen.map((r) => ({ name: r.name, wert: r.n + (r.n === 1 ? ' Fisch' : ' Fische'), balken: 'height: 100%; border-radius: 3px; background: #00FF5E; width: ' + Math.round(r.n / m * 100) + '%' })) };
    });
    return Object.assign({}, w, { seen: chips(this.seenNamen(), see, 'see'), zeiten: chips(['Diese Saison', 'Alles'], zeit, 'zeit'), stunden, listen, keineAnsitze: !(w.ansitze || []).length });
  }
}
return Component;
}
