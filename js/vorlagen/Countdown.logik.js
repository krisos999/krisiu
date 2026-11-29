// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/Countdown.js.
export default function (DCLogic) {
class Component extends DCLogic {
componentDidMount() { this.lauf(); }
lauf() {
clearInterval(this._i); this.setState({ n: 3 });
this._i = setInterval(() => { const n = ((this.state || {}).n || 3) - 1; if (n < 1) { clearInterval(this._i); this.fertig(); } else this.setState({ n: n }); }, 900);
}
// Im Entwurf läuft die Zählung in Schleife; in der App öffnet sich danach der Ansitz.
fertig() { this._t = setTimeout(() => this.lauf(), 1200); }
componentWillUnmount() { clearInterval(this._i); clearTimeout(this._t); }
renderVals() {
const n = (this.state || {}).n || 3;
return Object.assign({ ist3: n === 3, ist2: n === 2, ist1: n === 1, see: 'ACW Großer Weiher', planText: 'Dein Plan ist übernommen · 2 Ruten', aria: 'Ansitz startet in ' + n + ' – tippen überspringt', ueberspringen: () => {} }, this.extra());
}
extra() { return {}; }
}
return Component;
}
