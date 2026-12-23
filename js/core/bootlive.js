// Boot Live: eigene Android-App, die den Deeper im Futterboot empfängt. Eine Webseite darf das nicht (kein UDP),
// deshalb öffnet Krisiu die App über einen Link und gibt ihr das Gewässer mit. Daten gehen dabei nicht ins Netz.

/** Den Knopf gibt es nur auf Android und nur für Seen, deren 3D-Karte auf dem Handy liegt. */
export const bootMoeglich = () => /Android/i.test(navigator.userAgent);

/** Link, der Boot Live beim richtigen See öffnet. Fehlt die App, kommt man auf Maps mit einem Hinweis zurück. */
export function bootLink(see) {
  const zurueck = new URL('#/KantenFinder/bootfehlt', document.baseURI).href;
  return 'intent://see/' + encodeURIComponent(see.toUpperCase()) + '#Intent;scheme=bootlive;package=de.krisiu.boot;S.browser_fallback_url=' + encodeURIComponent(zurueck) + ';end';
}
