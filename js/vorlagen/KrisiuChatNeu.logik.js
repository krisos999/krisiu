// Logik aus dem Design-Entwurf (unverändert) – als Grundlage für js/seiten/KrisiuChatNeu.js.
export default function (DCLogic) {
class Component extends DCLogic {
componentDidMount() {
if (this._liste) this._liste.scrollTop = this._liste.scrollHeight;
this.antworten(this.gruss('ansitz'), []);
}
componentDidUpdate() { if (this._liste) this._liste.scrollTop = this._liste.scrollHeight; }
componentWillUnmount() { this.stopp(); }
stopp() { clearTimeout(this._t1); clearTimeout(this._t2); clearInterval(this._iv); }
M() { return {"denkt": ["🤔", "Krisiu denkt nach", "#a39f93", "#2e2e2e"], "genervt": ["😤", "Krisiu ist genervt", "#ff1e1e", "#ff1e1e"], "happy": ["😄", "Krisiu ist happy", "#00FF5E", "#00FF5E"], "freut": ["🎉", "Krisiu freut sich mit", "#00FF5E", "#00FF5E"], "daumen": ["🤞", "Krisiu drückt die Daumen", "#00FF5E", "#00FF5E"], "sorge": ["😟", "Krisiu macht sich Sorgen", "#ece8dc", "#ece8dc"], "rechnet": ["🧮", "Krisiu rechnet", "#a39f93", "#2e2e2e"], "neugierig": ["🧐", "Krisiu ist neugierig", "#a39f93", "#2e2e2e"], "lacht": ["😂", "Krisiu lacht", "#a39f93", "#2e2e2e"], "gaehnt": ["🥱", "Krisiu gähnt", "#a39f93", "#2e2e2e"], "vermisst": ["🥺", "Krisiu vermisst das Wasser", "#ece8dc", "#2e2e2e"], "unruhig": ["😬", "Krisiu wird unruhig", "#ece8dc", "#2e2e2e"], "aufgeregt": ["🤩", "Krisiu ist aufgeregt", "#00FF5E", "#00FF5E"], "friert": ["🥶", "Krisiu friert mit", "#ece8dc", "#ece8dc"], "zufrieden": ["😌", "Krisiu ist zufrieden", "#00FF5E", "#00FF5E"]}; }
/*KT-AN*/
// Krisius Auftakte und kurze Antworten – je 10 Fassungen (erzeugt aus umbau/krisiu_texte.py)
krisiuTexte() { return {"hallo": ["Ei gude!", "Hallo!", "Ei gude, wie?", "Na, du?", "Gude!", "Na, wie isses?", "Da bin ich.", "Ei, wer schreibt denn da?", "Krisiu hier.", "Moin – äh, gude!", "Gude! Was steht an?", "Hallo! Los, frag mich.", "Ei gude! Ich bin bereit – du auch?"], "nix": ["Die Karpfen haben heute Homeoffice. Ernsthaft: Schneider ist nur ein Zwischenstand. Bleib dran.", "Die Karpfen sind heut off. Schneider ist nur ein Zwischenstand – bleib sitzen.", "Der Run kommt garantiert, wenn du pinkeln bist. Also: trink was.", "Babbel net, die komme noch. Bis dahin: Köder frisch machen.", "Nix? Die Karpfen lesen grad deine Montage Korrektur. Geduld.", "Tote Hose. Ruhig Blut – Schneider ist nur ein Zwischenstand.", "Ei, die schlafen heut. Schneider ist nur ein Zwischenstand, gell.", "Die Karpfen sind auf Betriebsausflug. Eine Rute umlegen, dann sehen wir weiter.", "Mannomann, ruhig heut. Aber Schneider wird erst beim Einpacken gezählt.", "Nix los? Dann ist jetzt Zeit für Kaffee. Schneider ist nur ein Zwischenstand.", "Nix bisher? Dann ändern wir was: eine Rute umlegen, frischer Köder. Jetzt.", "Ruhig heut. Kopf hoch – ein Biss reicht, um den Tag zu drehen.", "Noch nix? Bleib aktiv, net nur warten. Neu legen bringt neue Chancen."], "muede": ["Ich auch. Leg dich hin, der Pieper weckt dich schon. Bissanzeiger an?", "Gähn. Ab in den Schlafsack – aber erst gucken, ob die Pieper an sind.", "Gut Nacht! Pieper laut, Kescher griffbereit, Augen zu.", "Schlaf ruhig. Wenn’s piept, bist du wach – da sind die Karpfen zuverlässig unhöflich.", "Hock net länger rum, leg dich hin. Bissanzeiger an?", "Ich penn auch gleich. Pieper an, Schuhe neben die Liege.", "Ei, dann schlaf. Wenn’s piept, bist du schneller wach, als du denkst.", "Müde? Normal. Leg dich hin – ich pass auf. Na ja, der Pieper passt auf.", "Gute Nacht. Lautstärke am Pieper prüfen, sonst hörst du nur mich schnarchen.", "Schlaf schön. Kescher nach vorn, Lampe um den Hals, Pieper an.", "Dann schlaf. Pieper an, Kescher bereit – morgen bist du wieder fit.", "Leg dich hin. Ausgeschlafen fängst du besser.", "Kurz Augen zu. Bissanzeiger an, Lautstärke hoch, dann ausruhen."], "danke": ["Passt scho. Und trink was, gell.", "Gern. Dafür bin ich da.", "Keine Ursache. Und jetzt fang was.", "Kein Ding. Bezahl mich in Fangfotos.", "Ei, gern doch.", "Passt. Ich nehm einen Kaffee, falls du fragst.", "Dafür net. Petri!", "Gern geschehen. Jetzt aber Ruten im Blick, gell.", "Bitte, bitte. Ich hab ja sonst nix zu tun.", "Immer. Petri Heil!", "Gern! Jetzt hol dir einen.", "Immer gern. Bleib dran!", "Kein Ding. Los, die Ruten warten."], "auf": {"genervt": ["Ach Junge …", "Mannomann, nee.", "Jetzt horch emol.", "Ei, hör doch uff.", "Ich sag’s in Liebe.", "Mein Blutdruck …", "Och nee.", "Tief durchatmen, Krisiu.", "Ich zähl jetzt bis drei.", "Des is net dein Ernst.", "Klartext.", "Komm, wir kriegen das hin.", "Jetzt mal direkt."], "happy": ["Ei gude!", "Gute Frage.", "Gern doch.", "Na klar!", "Klar.", "Da bin ich in meinem Element.", "Pass uff.", "Schön, dass du fragst.", "Jo.", "Dafür bin ich da.", "Gern, los geht’s.", "Klar, ich helf dir.", "Super Frage – pass auf."], "rechnet": ["Moment, ich rechne.", "Kurz nachgeguckt.", "Also, die Fakten.", "Ich hab’s durchgezählt.", "Zahlen lügen net.", "Pass uff.", "Nüchtern betrachtet.", "So sieht’s aus.", "Ohne Gebabbel.", "Gut, die Lage.", "Klare Zahlen.", "Kurz und klar.", "Hier die Fakten."], "aufgeregt": ["Ui!", "Jetzt wird’s gut.", "Halt dich fest.", "Auf geht’s!", "Ei, guck emol!", "Ich kann kaum stillsitzen.", "Ja!", "Darauf hab ich gewartet.", "Super!", "Jetzt aber!", "Jetzt gilt’s!", "Los, los, los!", "Das wird stark!"], "sorge": ["Ganz im Ernst.", "Hör zu.", "Ohne Spaß.", "Achtung.", "Jetzt mal ehrlich.", "Pass uff dich uff.", "Kurz und wichtig.", "Da versteh ich keinen Spaß.", "Erst du, dann der Fisch.", "Bitte ernst nehmen."], "friert": ["Brrr.", "Saukalt!", "Kalt, gell?", "Ich zitter schon beim Lesen.", "Mannomann, ist das frisch.", "Mütze auf, dann reden wir.", "Eisig.", "Da friert der Boilie am Haken.", "Ei, des zieht.", "Winter halt.", "Kalt, aber machbar.", "Warm einpacken und weiter.", "Kälte hin oder her – dranbleiben."], "daumen": ["Ich drück die Daumen.", "Toi, toi, toi.", "Das klappt.", "Wird schon.", "Dranbleiben, gell.", "Ich glaub dran.", "Daumen sind gedrückt.", "Auf geht’s.", "Petri Heil!", "Petri!", "Du packst das.", "Dranbleiben lohnt sich.", "Ich glaub an dich."], "freut": ["Sauber!", "Bravo!", "Jawoll!", "Ei, wunderbar!", "Super!", "Petri!", "So muss des!", "Ich freu mich mit!", "Stark!", "Na also!", "Klasse gemacht!", "Genau so!", "Starke Leistung!"], "zufrieden": ["War gut heut.", "Schön war’s.", "Feierabend, gell.", "So, genug für heut.", "Gut, Schluss für heut.", "Ei, des war’s.", "Gut gemacht.", "Einpacken gehört dazu.", "Bis zum nächsten Mal.", "Zufrieden? Ich schon.", "Starker Tag.", "Gut gemacht – bis bald.", "Das war gute Arbeit."]}}; }
krisiuWahl(key, liste) {
let m = {}; try { m = JSON.parse(localStorage.getItem('krisiu-fassungen') || '{}') || {}; if (localStorage.getItem('krisiu-fest') === '1') return liste[0]; } catch (e) { m = {}; }
const alt = Array.isArray(m[key]) ? m[key].filter((i) => i < liste.length) : [];
const alle = liste.map((x, i) => i), frei = alle.filter((i) => alt.indexOf(i) < 0);
const pool = frei.length ? frei : alle.filter((i) => i !== alt[alt.length - 1]);
const i = pool[Math.floor(Math.random() * pool.length)];
m[key] = (frei.length ? alt : []).concat([i]); try { localStorage.setItem('krisiu-fassungen', JSON.stringify(m)); } catch (e) {}
return liste[i];
}
/*KT-AUS*/
// Jede Antwort bekommt einen kurzen Auftakt passend zur Stimmung – so klingt dieselbe Auskunft nicht jedes Mal gleich.
wuerze(a) {
if (!a || a.fertig) return a;
const pool = this.krisiuTexte().auf[a.mood]; if (!pool) return a;
const auf = this.krisiuWahl('chat.auf.' + a.mood, pool);
const m = /^((?:🤦‍♂️)+\s*)/.exec(a.text);
return Object.assign({}, a, { text: m ? m[1] + auf + ' ' + a.text.slice(m[1].length) : auf + ' ' + a.text });
}
waehle(t) { return this.wuerze(this.waehleKern(t)); }
waehleKern(t) {
const f = t.toLowerCase();
const hat = (...w) => w.some((x) => f.indexOf(x) >= 0);
const allg = (this.state || {}).art === 'allgemein';
if (hat('zig nochmal')) return { mood: 'daumen', text: 'Klar, genau so wieder raus – gleiche Tiefe, gleicher Platz. Was läuft, lässt man laufen. Hakenspitze kurz checken, gell.' };
if (hat('nachfütter', 'mehr futter', 'noch mehr', 'nochmal füttern')) return { mood: 'genervt', text: '🤦‍♂️ Am Futter liegt’s net. Lass die Boilies im Eimer und probier lieber was anderes: ein Zig oder eine Rute umlegen.' };
if (hat('farb', 'gelb', 'pink', 'weiß', 'weiss')) return { mood: 'happy', text: 'Im trüben Weiher über Schlamm auffällig: Gelb, Weiß oder Pink als Pop-up oder Wafter – da muss man den Köder sehen. Im klaren Baggersee eher dezent, Braun oder Natur – da kennen die Fische jeden Trick.' };
if (hat('wann gehen', 'wann angeln', 'wann geht')) return { mood: 'aufgeregt', text: 'Sobald ★★★★ in der Vorhersage auftaucht, sag ich Bescheid – versprochen. Schau solang in „Ansitz planen“.' };
if (hat('umschwung', 'wird mild', 'milder')) return { mood: 'aufgeregt', text: 'Umschwung von kalt auf mild – genau auf so einen Tag warten wir! Dann nix wie hin und am besten bis in die Nacht bleiben.' };
if (hat('gewitter', 'sturm')) return { mood: 'sorge', text: 'Bei Gewitter zuerst du: Ruten flach legen, weg vom Wasser, Carbon leitet. Die Karpfen laufen dir net weg.' };
if (hat('frost', 'kalt', 'eis', 'frier')) return { mood: 'friert', text: 'Ich frier mit. Schlafsack zu, Mütze auf, was Heißes trinken. Die Karpfen stehen jetzt tief und träge – in einer kalten, stabilen Phase hat tiefes Wasser die besseren Karten als ein flacher Weiher.' };
if (hat('einpacken', 'heimfahr', 'feierabend', 'ich pack')) return { mood: 'zufrieden', text: 'Trag noch ein, wie’s war – auch Schneider sind Daten. Und sag daheim Bescheid, dass du losfährst.' };
if (hat('zig')) return { mood: 'rechnet', text: 'Zig lieber zu hoch anfangen und dann schrittweise runter. Läuft eine Tiefe, schreib sie dir auf – dann weißt du’s beim nächsten Mal. Und net alle halbe Stunde reinholen.' };
if (hat('futter', 'füttern', 'fütter', 'boilie', 'kilo', 'kg')) return { mood: 'rechnet', text: 'Bei der Kälte wenig. Zwei Hände pro Rute reichen. Lieber nachlegen, wenn’s beißt, als den Platz vorher zuschütten.' };
if (hat('platz', 'spot', 'stelle', 'wo ')) return allg ? { mood: 'rechnet', text: 'Im Winter tief und an Struktur: am Weiher die tiefsten Stellen und Kanten, am Baggersee die Kanten der Löcher – am besten, wo tiefes Wasser in kurzer Wurfweite liegt. Deine eigenen Plätze sag ich dir, sobald deine Startdatei drin ist.' } : { mood: 'rechnet', text: 'Im Winter tief und an Struktur – die flachen Enden kannst du dir sparen.' };
if (hat('wetter', 'druck', 'wind', 'beiß', 'beiss', 'chance', 'heute', 'nacht', 'wann')) return allg ? { mood: 'daumen', text: 'Schau in „Ansitz planen“, da rechne ich dir die nächsten Tage für deine Gewässer aus. Kurz gesagt: milde Nächte und fallender Druck sind gut, Frost und Nordost schlecht. Und wenn’s von kalt auf mild umschlägt – dann nix wie hin.' } : { mood: 'daumen', text: 'Druck fällt, die Nacht bleibt bei gut 4 °C – das passt. Der Nordost-Wind ist der Haken dran. Bleib dran.' };
if (hat('nix', 'nichts', 'kein biss', 'schneider', 'tote hose')) return { mood: 'lacht', text: this.krisiuWahl('chat.nix', this.krisiuTexte().nix), fertig: true };
if (hat('müde', 'schlafen', 'pennen')) return { mood: 'gaehnt', text: this.krisiuWahl('chat.muede', this.krisiuTexte().muede), fertig: true };
if (hat('gefangen', 'spiegler', 'schuppi', 'karpfen', 'fisch')) return { mood: 'freut', text: 'Trag ihn gleich ein, dann merk ich mir Platz, Köder und Wetter. Und schick den Kollegen ein Foto, gell.' };
if (hat('danke', 'merci')) return { mood: 'happy', text: this.krisiuWahl('chat.danke', this.krisiuTexte().danke), fertig: true };
return { mood: 'neugierig', text: 'Erzähl mal mehr. Ich kenn mich aus bei Wetter und Beißzeit, Futter, Platz und Rute umlegen, Köder und Zig, Frost – und bei deinem letzten Ansitz.' };
}
beschaeftigt() {
const st = this.state || {};
const v = st.verlauf || [];
const l = v[v.length - 1];
return !!this.status() || !!(l && l.krisiu && l.n < Array.from(l.voll).length);
}
status() { const st = this.state || {}; return st.status === undefined ? 'denkt' : st.status; }
amWasser() { return (this.state || {}).art !== 'allgemein'; }
antworten(s, verlauf) {
if (this.amWasser() && (s.mood === 'rechnet' || s.mood === 'neugierig')) s = Object.assign({}, s, { mood: 'happy' });
this.stopp();
this.setState({ verlauf: verlauf, eingabe: '', status: 'denkt' });
this._t1 = setTimeout(() => this.setState({ status: s.mood }), 1200);
this._t2 = setTimeout(() => this.tippen(s), 2400);
}
tippen(s) {
const st = this.state || {};
this.setState({ verlauf: (st.verlauf || []).concat([{ krisiu: true, mood: s.mood, voll: s.text, n: 0 }]), status: '' });
this._iv = setInterval(() => {
const w = ((this.state || {}).verlauf || []).slice();
const l = Object.assign({}, w[w.length - 1]);
const g = Array.from(l.voll).length;
l.n = Math.min(g, l.n + 2);
w[w.length - 1] = l;
this.setState({ verlauf: w });
if (l.n >= g) clearInterval(this._iv);
}, 38);
}
senden() {
const st = this.state || {};
const t = (st.eingabe || '').trim();
if (!t || this.beschaeftigt()) return;
this.antworten(this.waehle(t), (st.verlauf || []).concat([{ ich: true, text: t }]));
}
gruss(art) {
return art === 'allgemein'
? { mood: 'happy', text: this.krisiuWahl('chat.hallo', this.krisiuTexte().hallo) + ' Allgemeiner Chat, ohne Ansitz. Planung, Köder, Montagen – frag einfach.' }
: { mood: 'happy', text: this.krisiuWahl('chat.hallo', this.krisiuTexte().hallo) + ' ' + ((this.props.daten || {}).gruss || 'Was liegt an?') };
}
art(a) {
const st = this.state || {};
if ((st.verlauf || []).some((m) => m.ich)) return;
this.setState({ art: a });
this.antworten(this.gruss(a), []);
}
mehr(st) {
const allg = st.art === 'allgemein';
const an = "display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; box-sizing: border-box; border-radius: 12px; font: 600 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; cursor: pointer; border: 1px solid #00FF5E; background: #00FF5E; color: #000000";
const aus = "display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; box-sizing: border-box; border-radius: 12px; font: 600 17px/1 'Barlow Condensed', sans-serif; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; cursor: pointer; border: 1px solid #444444; background: #141414; color: #ece8dc";
return {
unter: allg ? 'allgemein · ohne Ansitz' : (this.props.daten || {}).unter || 'zum Ansitz',
leer: !(st.verlauf || []).some((m) => m.ich),
istAnsitz: !allg, istAllg: allg,
tabAnsitz: allg ? aus : an, tabAllg: allg ? an : aus,
zeigeAnsitz: () => this.art('ansitz'),
zeigeAllg: () => this.art('allgemein')
};
}
renderVals() {
const st = this.state || {};
const M = this.M();
const verlauf = (st.verlauf || []).map((m) => {
if (m.ich) return { ich: true, krisiu: false, text: m.text, label: '', labelStil: '', blase: '' };
const x = M[m.mood] || M.neugierig;
const z = Array.from(m.voll);
const fertig = m.n >= z.length;
return { ich: false, krisiu: true, text: z.slice(0, m.n).join('') + (fertig ? '' : ' ▍'), label: x[0] + ' ' + x[1], labelStil: "margin: 2px 0 -6px 40px; font-size: 12.5px; font-weight: 600; font-style: italic; color: " + x[2], blase: "flex: 1; min-width: 0; padding: 11px 14px; border-radius: 16px 16px 16px 4px; background: #0c0c0c; font-size: 15.5px; font-weight: 600; line-height: 1.38; white-space: pre-wrap; border: 1px solid " + x[3] };
});
const s = this.status();
const x = s ? M[s] : null;
return Object.assign({
amWasser: this.amWasser(),
verlauf: verlauf,
warte: !!s,
statusText: x ? x[1] + ' … ' + x[0] : '',
statusStil: x ? "padding: 11px 15px; border-radius: 16px 16px 16px 4px; background: #0c0c0c; font-size: 15px; font-style: italic; border: 1px solid " + x[3] + '; color: ' + (s === 'denkt' ? '#cfcabb' : x[2]) : '',
eingabe: st.eingabe || '',
tippe: (e) => this.setState({ eingabe: e.target.value }),
taste: (e) => { if (e.key === 'Enter') { e.preventDefault(); this.senden(); } },
senden: () => this.senden(),
liste: (el) => { this._liste = el; }
}, this.mehr ? this.mehr(st) : {});
}
}
return Component;
}
