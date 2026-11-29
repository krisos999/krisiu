// Krisiu-Mitteilungen – Cloudflare Worker (der Einstiegstarif reicht).
// Was er tut: Alle 15 Minuten schaut er in die Vorhersage (Bright Sky / DWD) für deine Gewässer und
// schickt deinem Handy eine Mitteilung, wenn es sich lohnt (Umschwung, Front, Wochenend-Ausblick, Warnungen),
// beim laufenden Ansitz abends „Alles okay? Kurz daheim melden“ und vor einer Front „Front im Anmarsch“.
// Datenschutz: Gespeichert wird nur, was die App ihm schickt (Gewässer-Lage, Schalter, Handy-Adresse für Mitteilungen).
// Die Mitteilung selbst geht ohne Inhalt raus; das Handy holt den Text hier ab.
//
// Einrichten (einmalig, im Cloudflare-Dashboard):
//   1. Workers & Pages → Worker erstellen → Name „krisiu“ → diesen Code einfügen → Bereitstellen.
//   2. Speicher → KV → Namespace „krisiu“ anlegen. Im Worker unter Einstellungen → Bindungen → KV: Variable KRISIU = krisiu.
//   3. Im Worker unter Einstellungen → Trigger → Cron: */15 * * * *
//   4. Die Worker-Adresse (https://krisiu.<dein-name>.workers.dev) in der App unter Mehr → Mitteilungen eintragen.

const TZ = 'Europe/Berlin';
const APP = 'https://krisos999.github.io/krisiu/';
const KOPF = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' };
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: Object.assign({ 'content-type': 'application/json' }, KOPF) });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: KOPF });
    const url = new URL(req.url), weg = url.pathname.replace(/\/+$/, '');
    try {
      if (weg === '' || weg === '/') return json({ ok: true, name: 'krisiu-mitteilungen' });
      if (weg === '/schluessel') return json({ schluessel: (await schluessel(env)).pub });
      if (req.method === 'POST' && weg === '/anmelden') {
        const d = await req.json();
        if (!d.id || !d.sub || !d.sub.endpoint) return json({ fehler: 'id und sub fehlen' }, 400);
        const alt = (await env.KRISIU.get('g:' + d.id, 'json')) || {};
        await env.KRISIU.put('g:' + d.id, JSON.stringify(Object.assign(alt, { id: d.id, sub: d.sub, einst: d.einst || alt.einst || {}, ansitz: d.ansitz === undefined ? alt.ansitz || null : d.ansitz, seit: alt.seit || Date.now() })));
        return json({ ok: true });
      }
      if (req.method === 'POST' && weg === '/ansitz') {
        const d = await req.json(), g = await env.KRISIU.get('g:' + d.id, 'json');
        if (!g) return json({ fehler: 'unbekannt' }, 404);
        g.ansitz = d.ansitz || null; if (!g.ansitz) g.gesendet = Object.assign({}, g.gesendet, { daheim: null, front: null });
        await env.KRISIU.put('g:' + d.id, JSON.stringify(g));
        return json({ ok: true });
      }
      if (req.method === 'POST' && weg === '/abmelden') { const d = await req.json(); await env.KRISIU.delete('g:' + d.id); return json({ ok: true }); }
      if (req.method === 'POST' && weg === '/keinezeit') {
        const d = await req.json(), g = await env.KRISIU.get('g:' + d.id, 'json');
        if (g) { g.keineZeitBis = Date.now() + 6 * 864e5; await env.KRISIU.put('g:' + d.id, JSON.stringify(g)); }
        return json({ ok: true });
      }
      if (weg === '/meldung') {
        const id = url.searchParams.get('id'); if (!id) return json([], 400);
        const liste = (await env.KRISIU.get('m:' + id, 'json')) || [];
        await env.KRISIU.delete('m:' + id);
        return json(liste);
      }
      if (req.method === 'POST' && weg === '/test') {
        const d = await req.json(), g = await env.KRISIU.get('g:' + d.id, 'json');
        if (!g) return json({ fehler: 'unbekannt' }, 404);
        const r = await melden(env, g, { art: 'test', titel: 'Krisiu sagt Hallo 👋', text: 'Mitteilungen klappen. Ich meld mich, wenn es sich lohnt – versprochen.' });
        return json({ ok: r.ok, status: r.status });
      }
      return json({ fehler: 'nicht gefunden' }, 404);
    } catch (e) { return json({ fehler: String(e && e.message || e) }, 500); }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(runde(env)); }
};

/* ---------- Zeit in Deutschland ---------- */
function ortszeit(ms = Date.now()) {
  const f = new Intl.DateTimeFormat('de-DE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false });
  const t = {}; f.formatToParts(new Date(ms)).forEach(p => { t[p.type] = p.value; });
  return { tag: t.year + '-' + t.month + '-' + t.day, std: Number(t.hour) % 24, min: Number(t.minute), wt: t.weekday.replace('.', '') };
}
const WT = { 'Mo': 1, 'Di': 2, 'Mi': 3, 'Do': 4, 'Fr': 5, 'Sa': 6, 'So': 0 };
const TAGNAME = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
/*KT-AN*/
// Je Mitteilung 10 Fassungen [Titel, Text] (erzeugt aus umbau/krisiu_texte.py)
const FASSUNGEN = {
 "daheim": [
  [
   "Alles okay bei dir? 🙂",
   "Schreib oder ruf kurz daheim an, dass alles in Ordnung ist."
  ],
  [
   "Daheim wartet jemand 🙂",
   "Kurz melden, dass alles gut ist. Geht schneller als ein Run."
  ],
  [
   "Schon daheim gemeldet? 🙂",
   "Schreib kurz heim, dass alles in Ordnung ist. Zwei Zeilen reichen."
  ],
  [
   "Gute Nacht sagen 🙂",
   "Ei, ruf kurz daheim an. Die Ruten laufen net weg."
  ],
  [
   "Kurz heimfunken 🙂",
   "Eine Nachricht nach Hause, gell. Sonst krieg ich Ärger."
  ],
  [
   "Alles gut am Wasser? 🙂",
   "Dann sag das auch daheim. Schreiben oder anrufen."
  ],
  [
   "Krisiu erinnert 🙂",
   "Daheim Bescheid geben. Ich bin ein guter Kumpel, aber kein Alibi."
  ],
  [
   "Kurz Bescheid geben 🙂",
   "Schreib oder ruf daheim an. Danach wieder Pieper-Dienst."
  ],
  [
   "Meld dich daheim 🙂",
   "Wer daheim Bescheid sagt, darf öfter ans Wasser. Alte Anglerweisheit."
  ],
  [
   "Kurzes Lebenszeichen 🙂",
   "Schreib heim, dass alles passt. Mach ich mit dir ja auch."
  ],
  [
   "Kurz daheim melden 🙂",
   "Eine Nachricht nach Hause, dann volle Konzentration auf die Ruten."
  ],
  [
   "Lebenszeichen schicken 🙂",
   "Schreib kurz heim. Danach wieder Fokus aufs Wasser."
  ],
  [
   "Daheim Bescheid sagen 🙂",
   "Jetzt anrufen oder schreiben. Dann bist du frei für die Nacht."
  ]
 ],
 "front": [
  [
   "Front im Anmarsch 🤞",
   "Front gegen {um} Uhr. Die zwei Stunden davor sind die besten – Kaffee kochen, wach bleiben."
  ],
  [
   "Front kommt 🤞",
   "Gegen {um} Uhr zieht die Front durch. Davor fressen sie – jetzt net schlafen!"
  ],
  [
   "Achtung, Front! 🤞",
   "Front gegen {um} Uhr. Die Stunden davor sind Gold. Kaffee aufsetzen."
  ],
  [
   "Front im Anmarsch 🤞",
   "Um {um} Uhr ist sie da. Bis dahin: wach bleiben, Kescher griffbereit."
  ],
  [
   "Jetzt wird’s spannend 🤞",
   "Front gegen {um} Uhr. Vor der Front fressen sie. Net einpacken!"
  ],
  [
   "Front gegen {um} Uhr 🤞",
   "Ei, jetzt bloß net pennen. Die zwei Stunden davor sind die besten."
  ],
  [
   "Die Front rollt an 🤞",
   "Gegen {um} Uhr. Die Karpfen merken das vor dir – bleib dran."
  ],
  [
   "Front im Anmarsch 🤞",
   "Bis {um} Uhr sind die besten Stunden. Schlafen kannst du daheim."
  ],
  [
   "Wach bleiben! 🤞",
   "Front gegen {um} Uhr. Die zwei Stunden davor sind die besten. Ich drück die Daumen."
  ],
  [
   "Front voraus 🤞",
   "Gegen {um} Uhr. Die Zeit davor ist deine – Thermoskanne auf."
  ],
  [
   "Front kommt – jetzt gilt’s 🤞",
   "Gegen {um} Uhr zieht sie durch. Die Stunden davor sind deine Chance. Wach bleiben!"
  ],
  [
   "Bereit machen 🤞",
   "Front gegen {um} Uhr. Davor fressen sie – Ruten scharf, Kescher bereit."
  ],
  [
   "Front gegen {um} Uhr 🤞",
   "Jetzt net einpacken. Die beste Zeit ist genau jetzt."
  ]
 ],
 "umschwung": [
  [
   "Umschwung kommt {tag} 🤞",
   "Erste milde Nacht nach der Kälte – {tag} am {see} {sterne}. Das ist deine Top-Beißphase."
  ],
  [
   "Umschwung kommt {tag} 🤞",
   "Die Kälte geht – {tag} am {see} {sterne}. Auf so einen Tag warten wir!"
  ],
  [
   "Es wird mild {tag} 🤞",
   "Erste milde Nacht – {tag} am {see} {sterne}. Los, Ruten packen!"
  ],
  [
   "Umschwung kommt {tag} 🤞",
   "Mild nach kalt – {tag} am {see} {sterne}. Ei, da müssen wir hin."
  ],
  [
   "Top-Phase kommt {tag} 🤞",
   "Umschwung von kalt auf mild – {tag} am {see} {sterne}. Kalender frei machen!"
  ],
  [
   "Umschwung kommt {tag} 🤞",
   "Die Karpfen tauen auf – {tag} am {see} {sterne}. Das ist deine Top-Beißphase."
  ],
  [
   "Jetzt aber! Umschwung {tag} 🤞",
   "Erste milde Nacht nach der Kälte – {tag} am {see} {sterne}. Nix wie hin."
  ],
  [
   "Umschwung kommt {tag} 🤞",
   "Aus kalt und klar wird mild und trüb – {tag} am {see} {sterne}. Das ist deine Top-Beißphase."
  ],
  [
   "Mildes Wetter kommt {tag} 🤞",
   "Nach der Kälte die erste milde Nacht – {tag} am {see} {sterne}. Ich pack schon mal."
  ],
  [
   "Umschwung kommt {tag} 🤞",
   "Darauf haben wir gewartet – {tag} am {see} {sterne}. Sag daheim schon mal Bescheid."
  ],
  [
   "Umschwung kommt {tag} 🤞",
   "Kalt wird mild – {tag} am {see} {sterne}. Das ist deine Chance. Plan den Tag ein!"
  ],
  [
   "Top-Beißphase {tag} 🤞",
   "Erste milde Nacht nach der Kälte – {tag} am {see} {sterne}. Ruten packen, los!"
  ],
  [
   "Jetzt zuschlagen 🤞",
   "Umschwung {tag} am {see} {sterne}. Genau auf so einen Tag haben wir gewartet. Sei dabei!"
  ]
 ],
 "frage": [
  [
   "Wann gehen wir angeln? 🤩",
   "{Tag} sieht richtig gut aus: {sterne} am {see}{warum}."
  ],
  [
   "Wann gehen wir angeln? 🤩",
   "{Tag} am {see}: {sterne}{warum}. Ich hab schon gepackt."
  ],
  [
   "Na, juckt’s? 🤩",
   "{Tag} sieht richtig gut aus: {sterne} am {see}{warum}."
  ],
  [
   "Auf, ans Wasser! 🤩",
   "{Tag}: {sterne} am {see}{warum}. Wann fahren wir?"
  ],
  [
   "Wann gehen wir angeln? 🤩",
   "{Tag}: {sterne} am {see}{warum}. Ei, des dürfen wir net verpassen."
  ],
  [
   "Ruten oder Sofa? 🤩",
   "{Tag} sieht richtig gut aus: {sterne} am {see}{warum}."
  ],
  [
   "Krisiu will ans Wasser 🤩",
   "{Tag}: {sterne} am {see}{warum}. Ich frag ja nur."
  ],
  [
   "Wann gehen wir angeln? 🤩",
   "{Tag} am {see}: {sterne}{warum}. Die Karpfen warten net ewig."
  ],
  [
   "Guck mal aufs Wetter 🤩",
   "{Tag} sieht richtig gut aus: {sterne} am {see}{warum}. Wann gehen wir?"
  ],
  [
   "Ich hätt da einen Termin 🤩",
   "{Tag}: {sterne} am {see}{warum}. Passt dir das?"
  ],
  [
   "Das ist dein Tag 🤩",
   "{Tag}: {sterne} am {see}{warum}. Trag ihn dir ein!"
  ],
  [
   "Los, ans Wasser 🤩",
   "{Tag} sieht richtig gut aus: {sterne} am {see}{warum}. Plan ihn ein."
  ],
  [
   "Sag zu! 🤩",
   "{Tag} am {see}: {sterne}{warum}. Ich bin dabei – du auch?"
  ]
 ],
 "wochenende": [
  [
   "Dein Wochenende 🎣",
   "{zeilen}"
  ],
  [
   "Wochenend-Check 🎣",
   "{zeilen}"
  ],
  [
   "Samstag, Sonntag, Karpfen? 🎣",
   "{zeilen}"
  ],
  [
   "So wird dein Wochenende 🎣",
   "{zeilen}"
  ],
  [
   "Wochenende am Wasser? 🎣",
   "{zeilen}"
  ],
  [
   "Ei gude, Wochenende! 🎣",
   "{zeilen}"
  ],
  [
   "Krisius Wochenend-Wetter 🎣",
   "{zeilen}"
  ],
  [
   "Plan fürs Wochenende 🎣",
   "{zeilen}"
  ],
  [
   "Wochenende – gehen wir? 🎣",
   "{zeilen}"
  ],
  [
   "Lohnt sich das Wochenende? 🎣",
   "{zeilen}"
  ]
 ],
 "gewitter": [
  [
   "Gewitter-Warnung ⚡",
   "{Tag} am {see} Gewitter möglich. Ruten flach legen, weg vom Wasser – Carbon leitet."
  ],
  [
   "Gewitter-Warnung ⚡",
   "{Tag} am {see} Gewitter möglich. Kein Spaß: Ruten flach, du weg vom Wasser. Carbon leitet."
  ],
  [
   "Achtung, Gewitter ⚡",
   "{Tag} am {see} Gewitter möglich. Ruten flach legen und Abstand zum Wasser – Carbon leitet."
  ],
  [
   "Gewitter möglich ⚡",
   "{Tag} am {see}. Carbonruten leiten Strom – flach legen, weg vom Wasser."
  ],
  [
   "Gewitter-Warnung ⚡",
   "{Tag} am {see} Gewitter möglich. Ruten flach legen, weg vom Wasser. Die Karpfen laufen dir net weg."
  ],
  [
   "Gewitter-Warnung ⚡",
   "{Tag} am {see} Gewitter möglich. Ruten flach, weg vom Wasser, net unter Bäume."
  ],
  [
   "Es kann krachen ⚡",
   "{Tag} am {see} Gewitter möglich. Ruten flach legen, weg vom Wasser – Carbon leitet."
  ],
  [
   "Gewitter-Warnung ⚡",
   "{Tag} am {see} Gewitter möglich. Da hört der Spaß auf: Ruten flach legen, du ins Auto."
  ],
  [
   "Gewitter im Anmarsch? ⚡",
   "{Tag} am {see} möglich. Ruten flach legen, weg vom Wasser. Kein Fisch ist das wert."
  ],
  [
   "Gewitter-Warnung ⚡",
   "{Tag} am {see} Gewitter möglich. Ruten flach legen und weg vom Wasser – ohne Diskussion."
  ]
 ],
 "sturm": [
  [
   "Sturm-Warnung 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Steht dein Zelt unter Bäumen?"
  ],
  [
   "Sturm-Warnung 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Guck mal hoch: Hängt ein Ast über deinem Zelt?"
  ],
  [
   "Achtung, Sturm 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Zelt weg von den Bäumen."
  ],
  [
   "Es bläst 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Heringe nachdrücken und schauen, was über dir hängt."
  ],
  [
   "Sturm-Warnung 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Steht das Zelt frei oder unterm Baum?"
  ],
  [
   "Sturm-Warnung 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Ei, alles festmachen – und weg von den Bäumen."
  ],
  [
   "Sturm möglich 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Kein Spaß: Äste fallen leise. Wo steht dein Zelt?"
  ],
  [
   "Sturm-Warnung 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Erst das Zelt sichern, dann an die Karpfen denken."
  ],
  [
   "Sturm-Warnung 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Zelt unter Bäumen? Dann umziehen."
  ],
  [
   "Festhalten 💨",
   "{Tag} am {see} Böen bis {boeen} km/h. Abspannen, festzurren, nach oben gucken."
  ]
 ],
 "frost": [
  [
   "Frostnacht 🥶",
   "Heut Nacht {grad} Grad am {see}. Schlafsack, Mütze und was Heißes dabei?"
  ],
  [
   "Frostnacht 🥶",
   "{grad} Grad heut Nacht am {see}. Saukalt! Schlafsack und Mütze am Mann?"
  ],
  [
   "Saukalt 🥶",
   "Heut Nacht {grad} Grad am {see}. Die Karpfen frieren net – du schon. Mütze dabei?"
  ],
  [
   "Frostnacht 🥶",
   "{grad} Grad in der Nacht am {see}. Ei, des wird frisch. Schlafsack zu, Mütze auf."
  ],
  [
   "Es wird kalt 🥶",
   "Nachts {grad} Grad am {see}. Ich zieh mir schon vom Zugucken was über. Du auch?"
  ],
  [
   "Frostnacht 🥶",
   "Heut Nacht {grad} Grad am {see}. Brrr. Was Heißes in die Kanne, Mütze net vergessen."
  ],
  [
   "Frostnacht 🥶",
   "{grad} Grad heut Nacht am {see}. Wer ohne Mütze schläft, ist selber schuld, gell."
  ],
  [
   "Brrr 🥶",
   "Frostnacht am {see}: {grad} Grad. Schlafsack, Mütze, heißer Tee – alles da?"
  ],
  [
   "Frostnacht 🥶",
   "Heut Nacht {grad} Grad am {see}. Kalt wie in Masuren im Januar. Pack dich ein."
  ],
  [
   "Frostnacht 🥶",
   "{grad} Grad in der Nacht am {see}. Die Schnur darf frieren, du bitte net."
  ],
  [
   "Frostnacht 🥶",
   "Heut Nacht {grad} Grad am {see}. Gut eingepackt hältst du durch: Mütze, Schlafsack, was Heißes!"
  ],
  [
   "Kalt, aber machbar 🥶",
   "{grad} Grad heut Nacht am {see}. Warm anziehen – dann bleibt der Kopf beim Angeln."
  ],
  [
   "Frostnacht 🥶",
   "Nachts {grad} Grad am {see}. Pack dich warm ein und zieh’s durch."
  ]
 ]
};
/*KT-AUS*/
/** Eine der 10 Fassungen einer Mitteilung – reihum und je Gerät gemerkt, damit nicht immer derselbe Satz kommt. */
function fass(g, art, w = {}) {
  const liste = FASSUNGEN[art], f = g.fass = g.fass || {};
  const alt = Array.isArray(f[art]) ? f[art].filter(i => i < liste.length) : [];
  const alle = liste.map((x, i) => i), frei = alle.filter(i => !alt.includes(i));
  const pool = frei.length ? frei : alle.filter(i => i !== alt[alt.length - 1]);
  const i = pool[Math.floor(Math.random() * pool.length)];
  f[art] = (frei.length ? alt : []).concat([i]);
  const fuellen = x => x.replace(/\{(\w+)\}/g, (y, k) => (w[k] != null ? w[k] : ''));
  return { titel: fuellen(liste[i][0]), text: fuellen(liste[i][1]) };
}
const gross = x => x.replace(/^./, c => c.toUpperCase());

/* ---------- Wetter (Bright Sky, Stundenwerte) ---------- */
async function stunden(lat, lon, tage) {
  const von = new Date(Date.now() - 864e5).toISOString(), bis = new Date(Date.now() + tage * 864e5).toISOString();
  const r = await fetch('https://api.brightsky.dev/weather?lat=' + lat.toFixed(4) + '&lon=' + lon.toFixed(4) + '&date=' + encodeURIComponent(von) + '&last_date=' + encodeURIComponent(bis) + '&tz=' + TZ);
  if (!r.ok) throw new Error('Wetter ' + r.status);
  const j = await r.json();
  return (j.weather || []).map(w => ({ t: Date.parse(w.timestamp), temp: w.temperature, p: w.pressure_msl, wind: w.wind_speed, boe: w.wind_gust_speed, dir: w.wind_direction, wolken: w.cloud_cover, regen: w.precipitation, lage: w.condition })).filter(h => Number.isFinite(h.t)).sort((a, b) => a.t - b.t);
}
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const R8 = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
const kompass = d => (isNum(d) ? R8[Math.round(((d % 360) + 360) % 360 / 45) % 8] : null);
/** Tageswerte wie in der App: Nacht davor 20–8 Uhr, Tag 8–20 Uhr. tag0 = Mitternacht (UTC-ms) des Tages in Deutschland. */
function tagesWerte(h, tag0) {
  const sel = (a, b) => h.filter(x => x.t >= a && x.t < b), v = (l, f) => l.map(x => x[f]).filter(isNum);
  const nacht = sel(tag0 - 4 * 36e5, tag0 + 8 * 36e5), tag = sel(tag0 + 8 * 36e5, tag0 + 20 * 36e5), ganz = sel(tag0, tag0 + 864e5);
  if (ganz.length < 12) return null;
  const p = v(ganz, 'p'), dirs = {};
  ganz.forEach(x => { const c = kompass(x.dir); if (c) dirs[c] = (dirs[c] || 0) + 1; });
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  return { nachtMin: v(nacht, 'temp').length ? Math.min(...v(nacht, 'temp')) : null, tagMax: v(tag, 'temp').length ? Math.max(...v(tag, 'temp')) : null,
    druckVon: p[0], druckBis: p[p.length - 1], druckMittel: mean(p), wind: Object.keys(dirs).sort((a, b) => dirs[b] - dirs[a])[0] || null,
    windKmh: mean(v(ganz, 'wind')), boeen: v(ganz, 'boe').length ? Math.max(...v(ganz, 'boe')) : null, wolken: mean(v(ganz, 'wolken')), regen: v(ganz, 'regen').reduce((s, x) => s + x, 0),
    gewitter: ganz.some(x => x.lage === 'thunderstorm') };
}
/** Sterne nach den Faustregeln des Anglers (gleich wie in der App). */
function sterne(t, vortag, art) {
  let p = 2; const dp = isNum(t.druckVon) && isNum(t.druckBis) ? t.druckBis - t.druckVon : null;   // Grundwert 2 wie in der App (29.11.)
  if (isNum(t.nachtMin)) { if (t.nachtMin < -2) p -= 1.5; else if (t.nachtMin < 0) p -= 1; else if (t.nachtMin < 3) p -= 0.5; else if (t.nachtMin >= 9) p += 1; else if (t.nachtMin >= 6) p += 0.5; }
  if (dp != null) { if (dp <= -4) p += 1; else if (dp <= -1.5) p += 0.5; else if (dp >= 4) p -= 1; else if (dp >= 1.5) p -= 0.5; }
  if (isNum(t.wolken)) { if (t.wolken >= 70) p += 0.5; else if (t.wolken <= 25 && isNum(t.druckMittel) && t.druckMittel >= 1022) p -= 0.5; }
  if (t.wind && (t.windKmh || 0) >= 6) { if (['S', 'SW', 'W'].includes(t.wind)) p += 0.5; else if (['N', 'NO', 'O'].includes(t.wind)) p -= 0.5; }
  if (isNum(t.tagMax)) { if (t.tagMax < 0) p -= 0.5; else if (t.tagMax >= 10 && t.tagMax <= 25) p += 0.5; else if (t.tagMax > 28) p -= 0.5; }   // Temperatur tagsüber
  if (vortag && isNum(vortag.tagMax) && isNum(t.tagMax)) { const d = t.tagMax - vortag.tagMax; if (d >= 2) p += 0.5; else if (d <= -3) p -= 0.5; }
  if (t.regen >= 0.5 && t.regen <= 8) p += 0.5; else if (t.regen > 20) p -= 0.5;
  if (vortag && isNum(vortag.nachtMin) && isNum(t.nachtMin) && t.nachtMin >= 6 && vortag.nachtMin >= 6) p += 0.5;   // Ideal: milde Nächte in Folge
  if (t.wind && (t.windKmh || 0) >= 12 && ['S', 'SW', 'W'].includes(t.wind)) p += 0.5;   // Ideal: frischer Wind aus Süd bis West
  if (isNum(t.druckMittel) && t.druckMittel <= 1010) p += 0.5;   // Ideal: Tiefdruck
  let umschwung = false;
  if (vortag && isNum(vortag.nachtMin) && isNum(t.nachtMin) && t.nachtMin - vortag.nachtMin >= 3 && (t.wolken || 0) >= 60 && ((vortag.wolken || 100) <= 50 || vortag.nachtMin < 2)) { p += 1; umschwung = true; }
  const kaltStabil = isNum(t.nachtMin) && t.nachtMin < 2 && dp != null && dp > -1.5 && (t.druckMittel || 0) >= 1018;
  const mildNass = isNum(t.nachtMin) && t.nachtMin >= 5 && t.regen >= 0.5;
  if (art === 'weiher') { p = 2 + (p - 2) * 1.2; if (kaltStabil) p -= 0.5; if (mildNass) p += 0.5; } else if (kaltStabil) p += 0.5;
  return { n: Math.max(1, Math.min(5, Math.round(p))), roh: p, umschwung };
}
/** Mitternacht eines Tages in Deutschland als UTC-ms (Sommer-/Winterzeit beachtet). */
function mitternacht(tagIso) {
  const [y, m, d] = tagIso.split('-').map(Number);
  for (const off of [1, 2]) { const ms = Date.UTC(y, m - 1, d, 0 - off, 0); const o = ortszeit(ms); if (o.tag === tagIso && o.std === 0) return ms; }
  return Date.UTC(y, m - 1, d, -1, 0);
}
const plusTag = (tagIso, n) => { const d = new Date(tagIso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* ---------- Eine Runde (Cron) ---------- */
async function runde(env) {
  const jetzt = ortszeit();
  let cursor;
  do {
    const l = await env.KRISIU.list({ prefix: 'g:', cursor });
    for (const k of l.keys) {
      const g = await env.KRISIU.get(k.name, 'json'); if (!g || !g.sub) continue;
      try { if (await pruefe(env, g, jetzt)) await env.KRISIU.put(k.name, JSON.stringify(g)); } catch (e) { /* nächste Runde */ }
    }
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
}

async function pruefe(env, g, jetzt) {
  const e = g.einst || {}, s = g.gesendet = g.gesendet || {};
  let geaendert = false;
  const merke = (k, v) => { s[k] = v; geaendert = true; };
  // Beim Ansitz: daheim melden (einmal am Abend zur gewählten Uhrzeit)
  const a = g.ansitz;
  if (a && e.daheim && e.daheim.an) {
    const [hh, mm] = String(e.daheim.um || '21:30').split(':').map(Number);
    const faellig = jetzt.std > hh || (jetzt.std === hh && jetzt.min >= mm);
    if (faellig && s.daheim !== jetzt.tag && Date.now() - a.start > 30 * 60000) {
      await melden(env, g, Object.assign({ art: 'daheim', nummer: e.daheim.nummer || null, name: e.daheim.name || null }, fass(g, 'daheim')));
      merke('daheim', jetzt.tag);
    }
  }
  // Beim Ansitz: Front im Anmarsch (höchstens alle 6 Stunden)
  if (a && isNum(a.lat) && e.front !== false && (!s.front || Date.now() - s.front > 6 * 36e5) && jetzt.min < 15) {
    const h = await stunden(a.lat, a.lon, 1), jetztMs = Date.now();
    const vor = h.filter(x => x.t >= jetztMs - 36e5 && x.t <= jetztMs + 9 * 36e5 && isNum(x.p));
    if (vor.length >= 6) {
      const p0 = vor[0].p; let tief = vor[0];
      vor.forEach(x => { if (x.p < tief.p) tief = x; });
      const fall = p0 - tief.p, nach = h.filter(x => x.t > tief.t && x.t <= tief.t + 4 * 36e5 && isNum(x.p));
      const steigtDanach = nach.length && Math.max(...nach.map(x => x.p)) - tief.p >= 1;
      if (fall >= 3 && (steigtDanach || nach.some(x => (x.regen || 0) >= 1))) {
        const um = ortszeit(tief.t).std;
        await melden(env, g, Object.assign({ art: 'front' }, fass(g, 'front', { um })));
        merke('front', Date.now());
      }
    }
  }
  // Vorhersage für die Gewässer: einmal am Tag gegen 18 Uhr, Wochenend-Ausblick donnerstags 19 Uhr
  const seen = (e.seen || []).filter(x => isNum(x.lat) && x.an !== false);
  if (!seen.length) return geaendert;
  const tagesCheck = jetzt.std >= 18 && s.tag !== jetzt.tag;
  const wochenende = e.wochenende !== false && WT[jetzt.wt] === 4 && jetzt.std >= 19 && s.we !== jetzt.tag;
  const warnCheck = e.warnungen !== false && jetzt.std >= 17 && s.warn !== jetzt.tag;
  if (!tagesCheck && !wochenende && !warnCheck) return geaendert;
  const min = e.minSterne || 4, tage = [];
  for (const L of seen) {
    const h = await stunden(L.lat, L.lon, 5);
    for (let i = 0; i <= 4; i++) {
      const tag = plusTag(jetzt.tag, i), t0 = mitternacht(tag), t = tagesWerte(h, t0), v = tagesWerte(h, t0 - 864e5);
      if (t) tage.push({ L, i, tag, t, b: sterne(t, v, L.art) });
    }
  }
  const name = x => (x.i === 0 ? 'heute' : x.i === 1 ? 'morgen' : TAGNAME[new Date(x.tag + 'T12:00:00Z').getUTCDay()]);
  const st = n => '★'.repeat(n);
  if (tagesCheck) {
    merke('tag', jetzt.tag);
    const um = tage.filter(x => x.i >= 1 && x.i <= 3 && x.b.umschwung).sort((x, y) => x.i - y.i)[0];
    if (um && e.umschwung !== false && s.umschwungTag !== um.tag) {
      await melden(env, g, Object.assign({ art: 'umschwung' }, fass(g, 'umschwung', { tag: name(um), see: um.L.short, sterne: st(um.b.n) })));
      merke('umschwungTag', um.tag);
    } else if (!(g.keineZeitBis > Date.now())) {
      const best = tage.filter(x => x.i >= 1).sort((x, y) => y.b.roh - x.b.roh)[0];
      const woche = Math.floor(Date.now() / (7 * 864e5));
      if (best && best.b.n >= min && s.frageWoche !== woche) {
        const d = best.t, warum = [isNum(d.nachtMin) && d.nachtMin >= 4 ? 'mild' : null, isNum(d.druckVon) && d.druckBis - d.druckVon <= -1.5 ? 'der Druck fällt' : null].filter(Boolean).join(' und ');
        await melden(env, g, Object.assign({ art: 'frage' }, fass(g, 'frage', { Tag: gross(name(best)), sterne: st(best.b.n), see: best.L.short, warum: warum ? ', ' + warum : '' })));
        merke('frageWoche', woche);
      }
    }
  }
  if (wochenende) {
    merke('we', jetzt.tag);
    const we = tage.filter(x => x.i === 2 || x.i === 3);
    if (we.length) {
      const zeilen = seen.map(L => L.short + ': Sa ' + st((we.find(x => x.L === L && x.i === 2) || { b: { n: 0 } }).b.n) + ' · So ' + st((we.find(x => x.L === L && x.i === 3) || { b: { n: 0 } }).b.n));
      await melden(env, g, Object.assign({ art: 'wochenende' }, fass(g, 'wochenende', { zeilen: zeilen.join(' – ') })));
    }
  }
  if (warnCheck) {
    merke('warn', jetzt.tag);
    const morgen = tage.filter(x => x.i <= 1);
    const frost = morgen.find(x => x.i === 1 && isNum(x.t.nachtMin) && x.t.nachtMin < 0 && g.ansitz);
    const sturm = morgen.find(x => isNum(x.t.boeen) && x.t.boeen >= 60);
    const gew = morgen.find(x => x.t.gewitter);
    const w = gew ? fass(g, 'gewitter', { Tag: gross(name(gew)), see: gew.L.short })
      : sturm ? fass(g, 'sturm', { Tag: gross(name(sturm)), see: sturm.L.short, boeen: Math.round(sturm.t.boeen) })
        : frost ? fass(g, 'frost', { grad: Math.round(frost.t.nachtMin), see: frost.L.short }) : null;
    if (w) await melden(env, g, Object.assign({ art: 'warnung' }, w));
  }
  return geaendert;
}

/* ---------- Mitteilung ablegen und Web-Push ohne Inhalt schicken ---------- */
async function melden(env, g, m) {
  const key = 'm:' + g.id, liste = (await env.KRISIU.get(key, 'json')) || [];
  liste.push(Object.assign({ zeit: Date.now() }, m));
  await env.KRISIU.put(key, JSON.stringify(liste.slice(-10)), { expirationTtl: 3 * 864e5 });
  const k = await schluessel(env), ziel = new URL(g.sub.endpoint);
  const jwt = await vapidJwt(k, ziel.origin);
  const r = await fetch(g.sub.endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'high', Authorization: 'vapid t=' + jwt + ', k=' + k.pub, 'Content-Length': '0' } });
  if (r.status === 404 || r.status === 410) await env.KRISIU.delete('g:' + g.id);   // Handy hat sich abgemeldet
  return r;
}

/* ---------- VAPID: Schlüssel einmal erzeugen und im KV behalten ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uText = t => b64u(new TextEncoder().encode(t));
async function schluessel(env) {
  let k = await env.KRISIU.get('vapid', 'json');
  if (!k) {
    const paar = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const priv = await crypto.subtle.exportKey('jwk', paar.privateKey), pub = await crypto.subtle.exportKey('raw', paar.publicKey);
    k = { priv, pub: b64u(pub) };
    await env.KRISIU.put('vapid', JSON.stringify(k));
  }
  return k;
}
async function vapidJwt(k, aud) {
  const kopf = b64uText(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const inhalt = b64uText(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP }));
  const key = await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(kopf + '.' + inhalt));
  return kopf + '.' + inhalt + '.' + b64u(sig);
}
