// Antworten auf Krisius Hinweise im Ansitz – passend zum Thema (Wunsch des Anglers 29.11.: nicht immer „Okay / Später“).
// Je Thema mehrere Paare [ja, nein, wirkung]. ja = erledigt, kommt für diesen Anlass nicht wieder.
// wirkung von nein: 'weg' = auch erledigt; 'spaeter' = in 45 Minuten noch einmal.
export const KNOEPFE = {
  dunkel: [['Bleiben drin', 'Pack gleich ein', 'weg'], ['Ich bleib dran', 'Mal sehen', 'weg'], ['Liegen lassen', 'Eher nicht', 'weg']],
  nachDunkel: [['Ruhig Blut', 'Ich leg neu', 'weg'], ['Ich wart’s ab', 'Bin ich doch', 'weg'], ['Danke', 'Weiß ich', 'weg']],
  druckFaellt: [['Ich bleib dran', 'Mal sehen', 'weg'], ['Bin bereit', 'Erst wenn’s piept', 'weg'], ['Läuft!', 'Abwarten', 'weg']],
  druckSteigt: [['Köder kleiner', 'Bleibt so', 'weg'], ['Weniger Futter', 'Passt schon', 'weg'], ['Mach ich', 'Nee', 'weg']],
  frost: [['Mütze ist auf', 'Mir ist warm', 'weg'], ['Schlafsack ist da', 'Gleich', 'spaeter'], ['Alles dabei', 'Hol ich noch', 'spaeter']],
  hitze: [['Trink ich', 'Gleich', 'spaeter'], ['Wasser ist da', 'Hab grad', 'weg'], ['Prost', 'Später', 'spaeter']],
  sturm: [['Prüf ich', 'Steht sicher', 'weg'], ['Mach ich sofort', 'Schon gemacht', 'weg'], ['Danke', 'Alles fest', 'weg']],
  fehlbiss: [['Check ich', 'Haken ist scharf', 'weg'], ['Neu gelegt', 'Bleibt liegen', 'weg'], ['Mach ich', 'Gleich', 'spaeter']],
  fang: [['Petri Dank!', 'Kein Foto', 'weg'], ['Foto ist raus', 'Später', 'spaeter'], ['Mach ich', 'Nö', 'weg']],
  ohne6: [['Leg neu', 'Bleibt liegen', 'weg'], ['Eine wandert', 'Geduld', 'weg'], ['Mach ich', 'Noch nicht', 'spaeter']],
  ohne24: [['Zig probier ich', 'Bleib am Grund', 'weg'], ['Gute Idee', 'Nee', 'weg'], ['Mach ich', 'Später', 'spaeter']],
  regenKommt: [['Schirm steht', 'Gleich', 'spaeter'], ['Danke', 'Hab’s gesehen', 'weg'], ['Mach ich', 'Ist nur Niesel', 'weg']],
  windDreht: [['Schau ich', 'Bleib, wo ich bin', 'weg'], ['Danke', 'Weiß ich', 'weg'], ['Interessant', 'Egal', 'weg']],
  fenster: [['Bin bereit', 'Gleich', 'spaeter'], ['Alles scharf', 'Noch nicht', 'spaeter'], ['Los geht’s', 'Mal sehen', 'weg']],
  vollmond: [['Schnur runter', 'Passt so', 'weg'], ['Danke', 'Seh ich', 'weg'], ['Mach ich', 'Egal', 'weg']],
  neumond: [['Lampe liegt bereit', 'Hab Licht', 'weg'], ['Danke', 'Weiß ich', 'weg'], ['Leg ich hin', 'Gleich', 'spaeter']],
  koederCheck: [['Check ich', 'Alles sauber', 'weg'], ['Hol ich rein', 'Bleibt drin', 'weg'], ['Mach ich', 'Gleich', 'spaeter']],
  beobachten: [['Trag ich ein', 'Nix zu sehen', 'weg'], ['Mach ich', 'Gleich', 'spaeter'], ['Gute Idee', 'Später', 'spaeter']],
  morgen: [['Bin wach', 'Noch 5 Minuten', 'spaeter'], ['Kaffee läuft', 'Ich schlaf', 'weg'], ['Bereit', 'Gleich', 'spaeter']]
};
/** Das Antwort-Paar für ein Thema; gleicher Anlass = gleiches Paar (springt nicht beim neu Zeichnen). */
export function knoepfe(thema, anlass) {
  const l = KNOEPFE[thema];
  if (!l) return ['Okay', 'Später', 'spaeter'];
  let h = 7; for (const c of String(anlass || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return l[h % l.length];
}
